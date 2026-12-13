import type { Fact, Source } from "../model/fact.ts";
import type {
	CommitFacts,
	FileTexts,
	PullFacts,
	PullFiles,
	ReleaseFacts,
	SinceFacts,
	TreeFacts,
} from "../model/github.ts";
import { apiCore, available, unavailable } from "./api-core.ts";
import {
	linkPages,
	readCommitChange,
	readCommitFileCount,
	readCommitList,
	readFirstSha,
	readLanguages,
	readPull,
	readPullFilePaths,
	readReleases,
	readRepo,
	readSince,
	readTree,
} from "./github-read.ts";
import {
	commitBeforeUrl,
	commitsUrl,
	commitUrl,
	compareUrl,
	githubApi,
	languagesUrl,
	pullFilesUrl,
	pullUrl,
	rawUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "./github-urls.ts";
import type { RepoProvider } from "./provider.ts";
import type { Transport } from "./transport.ts";

const jsonAccept = "application/vnd.github+json";
const rawAccept = "application/vnd.github.raw+json";
/** A README or a selected file is read up to this size; the rest is cut and the fact says so. */
const readmeCap = 1024 * 1024;
const fileCap = 256 * 1024;
/** A spreadsheet is read whole or not at all; a bill of materials is a few kilobytes, a photo-heavy workbook is not one. */
const spreadsheetCap = 2 * 1024 * 1024;
const pageSize = 100;

export type GithubClientOptions = {
	/** The clock, for `readAt` and for a retry-after reset time (tests fix it). */
	now?: () => Date;
};

/**
 * The GitHub client: the reads every host has, from api.github.com and raw.githubusercontent.com (a file
 * is one request that does not count against the API limit), and the pull request of a contribution,
 * which only GitHub has.
 */
export type GithubClient = RepoProvider & {
	getPull(
		owner: string,
		repo: string,
		number: number,
	): Promise<Fact<PullFacts>>;
	getPullFiles(
		owner: string,
		repo: string,
		number: number,
	): Promise<Fact<PullFiles>>;
};

export function githubClient(
	transport: Transport,
	options: GithubClientOptions = {},
): GithubClient {
	const core = apiCore(transport, {
		hostName: "GitHub",
		apiBase: githubApi,
		ratePrefix: "x-ratelimit-",
		accept: jsonAccept,
		...(options.now ? { now: options.now } : {}),
	});
	const { source, call, parse, readFact, notWhatAsked } = core;

	async function releasesFact(
		src: Source,
		owner: string,
		repo: string,
	): Promise<Fact<ReleaseFacts>> {
		const reply = await call(releasesUrl(owner, repo));
		if (!reply.ok) return unavailable(reply.why, src);
		const parsed = parse(reply);
		if ("why" in parsed) return unavailable(parsed.why, src);
		const truncated = linkPages(reply.headers.link).next !== undefined;
		return available({ releases: readReleases(parsed.value), truncated }, src);
	}

	/** The oldest commit with the number of files it touched; if its detail cannot be read, with the reason. */
	async function withDetail(
		owner: string,
		repo: string,
		oldest: NonNullable<CommitFacts["oldest"]>,
	): Promise<NonNullable<CommitFacts["oldest"]>> {
		const reply = await call(commitUrl(owner, repo, oldest.sha));
		if (!reply.ok) return { ...oldest, detailUnavailable: reply.why };
		const parsed = parse(reply);
		if ("why" in parsed) return { ...oldest, detailUnavailable: parsed.why };
		const filesChanged = readCommitFileCount(parsed.value);
		return filesChanged === undefined
			? { ...oldest, detailUnavailable: notWhatAsked }
			: { ...oldest, filesChanged };
	}

	return {
		rateLimit: core.rateLimit,

		async getRepo(owner, repo) {
			const src = source(
				"GitHub repository",
				`https://github.com/${owner}/${repo}`,
			);
			const fact = await readFact(src, repoUrl(owner, repo), readRepo);
			if (!fact.ok) return fact;
			const asked = `${owner}/${repo}`;
			if (fact.value.fullName.toLowerCase() !== asked.toLowerCase()) {
				return available({ ...fact.value, movedFrom: asked }, src);
			}
			return fact;
		},

		async getTree(owner, repo, ref) {
			const src = source(
				"Files in the repository",
				`https://github.com/${owner}/${repo}/tree/${ref}`,
			);
			const emptyRepository: TreeFacts = {
				entries: [],
				truncated: false,
				empty: true,
			};
			const all = await readFact(
				src,
				treeUrl(owner, repo, ref),
				readTree,
				(status) => (status === 409 ? emptyRepository : undefined),
			);
			if (all.ok || all.why.reason !== "too-large") return all;
			// So many files that the list is bigger than one answer may be: the top folder alone says
			// whether there is a README, a license or a dependency file, and the list counts as cut.
			const top = await readFact(
				src,
				treeUrl(owner, repo, ref, true),
				readTree,
			);
			return top.ok ? available({ ...top.value, truncated: true }, src) : all;
		},

		async getReadme(owner, repo) {
			const src = source(
				"README",
				`https://github.com/${owner}/${repo}#readme`,
			);
			const reply = await call(readmeUrl(owner, repo), rawAccept, readmeCap);
			if (!reply.ok) return unavailable(reply.why, src);
			return available({ text: reply.body, truncated: reply.truncated }, src);
		},

		getLanguages(owner, repo) {
			const src = source("Languages", `https://github.com/${owner}/${repo}`);
			return readFact(src, languagesUrl(owner, repo), readLanguages);
		},

		async getCommitFacts(owner, repo) {
			const src = source(
				"Commit history",
				`https://github.com/${owner}/${repo}/commits`,
			);
			const first = await call(commitsUrl(owner, repo));
			if (!first.ok) {
				return first.status === 409
					? available({ count: 0, recent: [] }, src)
					: unavailable(first.why, src);
			}
			const firstPage = parse(first);
			if ("why" in firstPage) return unavailable(firstPage.why, src);
			const recent = readCommitList(firstPage.value);
			let oldest = recent.at(-1);
			if (oldest === undefined) return available({ count: 0, recent }, src);
			let count = recent.length;
			const lastPage = linkPages(first.headers.link).last;
			if (lastPage !== undefined && lastPage > 1) {
				const last = await call(commitsUrl(owner, repo, lastPage));
				if (!last.ok) return unavailable(last.why, src);
				const parsed = parse(last);
				if ("why" in parsed) return unavailable(parsed.why, src);
				const oldestPage = readCommitList(parsed.value);
				count = (lastPage - 1) * pageSize + oldestPage.length;
				oldest = oldestPage.at(-1) ?? oldest;
			}
			return available(
				{ count, recent, oldest: await withDetail(owner, repo, oldest) },
				src,
			);
		},

		getCommitChange(owner, repo, { sha }) {
			const src = source(
				"Files of a commit",
				`https://github.com/${owner}/${repo}/commit/${sha}`,
			);
			return readFact(src, commitUrl(owner, repo, sha), readCommitChange);
		},

		async getChangesSince(owner, repo, branch, cut) {
			const src = source(
				"Work since an earlier submission",
				`https://github.com/${owner}/${repo}/commits/${encodeURIComponent(branch)}`,
			);
			const before = await call(commitBeforeUrl(owner, repo, cut));
			if (!before.ok) return unavailable(before.why, src);
			const earlier = parse(before);
			if ("why" in earlier) return unavailable(earlier.why, src);
			const base = readFirstSha(earlier.value);
			if (base === undefined) {
				const everything: SinceFacts = {
					cut,
					noEarlierCommit: true,
					commits: 0,
					subjects: [],
					files: [],
					filesTruncated: false,
				};
				return available(everything, src);
			}
			const compared = await call(compareUrl(owner, repo, base, branch));
			if (!compared.ok) return unavailable(compared.why, src);
			const parsed = parse(compared);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const since = readSince(parsed.value);
			if (since === undefined) return unavailable(notWhatAsked, src);
			// A next page may be more commits only: the files are cut when the page is full as well.
			const filesTruncated =
				linkPages(compared.headers.link).next !== undefined &&
				since.files.length >= pageSize;
			return available(
				{ cut, noEarlierCommit: false, ...since, filesTruncated },
				src,
			);
		},

		getReleases(owner, repo) {
			const src = source(
				"Releases",
				`https://github.com/${owner}/${repo}/releases`,
			);
			return releasesFact(src, owner, repo);
		},

		getPull(owner, repo, number) {
			const src = source(
				"Pull request",
				`https://github.com/${owner}/${repo}/pull/${number}`,
			);
			return readFact(src, pullUrl(owner, repo, number), readPull);
		},

		async getPullFiles(owner, repo, number) {
			const src = source(
				"Files changed",
				`https://github.com/${owner}/${repo}/pull/${number}/files`,
			);
			const reply = await call(pullFilesUrl(owner, repo, number));
			if (!reply.ok) return unavailable(reply.why, src);
			const parsed = parse(reply);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const truncated = linkPages(reply.headers.link).next !== undefined;
			return available(
				{ paths: readPullFilePaths(parsed.value), truncated },
				src,
			);
		},

		async getFileTexts(owner, repo, ref, paths) {
			const src = source(
				"Selected files",
				`https://github.com/${owner}/${repo}/tree/${ref}`,
			);
			const texts: FileTexts = {};
			for (const path of paths) {
				const reply = await call(
					rawUrl(owner, repo, ref, path),
					"text/plain",
					fileCap,
				);
				texts[path] = reply.ok
					? { ok: true, text: reply.body, truncated: reply.truncated }
					: { ok: false, why: reply.why };
			}
			return available(texts, src);
		},

		async getFileBytes(owner, repo, ref, path) {
			const src = source("Selected file", rawUrl(owner, repo, ref, path));
			const reply = await call(
				src.url,
				"application/octet-stream",
				spreadsheetCap,
				true,
			);
			if (!reply.ok) return unavailable(reply.why, src);
			if (reply.truncated) return unavailable({ reason: "too-large" }, src);
			return available(reply.bytes ?? new Uint8Array(), src);
		},
	};
}
