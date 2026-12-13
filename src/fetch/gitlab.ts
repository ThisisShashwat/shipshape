import type { Fact } from "../model/fact.ts";
import type {
	CommitChange,
	CommitFacts,
	CommitSummary,
	FileTexts,
	ReadmeText,
	ReleaseFacts,
	SinceFacts,
	TreeEntry,
	TreeFacts,
} from "../model/github.ts";
import { apiCore, available, unavailable } from "./api-core.ts";
import {
	readCommitList,
	readDiffFiles,
	readLanguages,
	readProject,
	readReleases,
	readSince,
	readTreePage,
} from "./gitlab-read.ts";
import {
	commitBeforeUrl,
	commitDiffUrl,
	commitsUrl,
	compareUrl,
	gitlabApi,
	languagesUrl,
	projectPage,
	projectUrl,
	rawFileUrl,
	releasesUrl,
	topTreeUrl,
	treeUrl,
} from "./gitlab-urls.ts";
import type { RepoProvider } from "./provider.ts";
import { pickReadme } from "./readme-pick.ts";
import type { Transport } from "./transport.ts";

const readmeCap = 1024 * 1024;
const fileCap = 256 * 1024;
const spreadsheetCap = 2 * 1024 * 1024;
/** GitLab lists a tree and the commits 100 to a page and gives no total: a long one is read to this many pages and then counted as cut. */
const pagesMax = 30;

export type GitlabClientOptions = {
	/** The clock, for `readAt` and for a retry-after reset time (tests fix it). */
	now?: () => Date;
};

/**
 * The GitLab client (gitlab.com, anonymous): the reads every host has, from its REST API. GitLab
 * rate-limits an address, 500 requests an hour without a token. Nothing throws.
 */
export function gitlabClient(
	transport: Transport,
	options: GitlabClientOptions = {},
): RepoProvider {
	const core = apiCore(transport, {
		hostName: "GitLab",
		apiBase: gitlabApi,
		ratePrefix: "ratelimit-",
		accept: "application/json",
		...(options.now ? { now: options.now } : {}),
	});
	const { source, call, parse, readFact, notWhatAsked } = core;

	async function defaultBranch(
		owner: string,
		repo: string,
	): Promise<Fact<string>> {
		const info = await provider.getRepo(owner, repo);
		return info.ok
			? available(info.value.defaultBranch, info.source)
			: unavailable(info.why, info.source);
	}

	/** The number of files a commit changed, or why that could not be read. */
	async function withDetail(
		owner: string,
		repo: string,
		oldest: NonNullable<CommitFacts["oldest"]>,
	): Promise<NonNullable<CommitFacts["oldest"]>> {
		const reply = await call(commitDiffUrl(owner, repo, oldest.sha));
		if (!reply.ok) return { ...oldest, detailUnavailable: reply.why };
		const parsed = parse(reply);
		if ("why" in parsed) return { ...oldest, detailUnavailable: parsed.why };
		const files = readDiffFiles(parsed.value);
		return files === undefined
			? { ...oldest, detailUnavailable: notWhatAsked }
			: { ...oldest, filesChanged: files.length };
	}

	const provider: RepoProvider = {
		rateLimit: core.rateLimit,

		async getRepo(owner, repo) {
			const src = source("GitLab repository", projectPage(owner, repo));
			const fact = await readFact(src, projectUrl(owner, repo), readProject);
			if (!fact.ok) return fact;
			const asked = `${owner}/${repo}`;
			return fact.value.fullName.toLowerCase() === asked.toLowerCase()
				? fact
				: available({ ...fact.value, movedFrom: asked }, src);
		},

		async getTree(owner, repo, ref) {
			const src = source(
				"Files in the repository",
				`${projectPage(owner, repo)}/-/tree/${ref}`,
			);
			const entries: TreeEntry[] = [];
			for (let page = 1; page <= pagesMax; page += 1) {
				const reply = await call(treeUrl(owner, repo, ref, page));
				if (!reply.ok) {
					// A project with no commit has no branch to list.
					return page === 1 && reply.status === 404
						? available({ entries: [], truncated: false, empty: true }, src)
						: unavailable(reply.why, src);
				}
				const parsed = parse(reply);
				if ("why" in parsed) return unavailable(parsed.why, src);
				const found = readTreePage(parsed.value);
				if (found === undefined) return unavailable(notWhatAsked, src);
				entries.push(...found);
				if (!reply.headers["x-next-page"]) {
					const done: TreeFacts = { entries, truncated: false, empty: false };
					return available(done, src);
				}
			}
			return available({ entries, truncated: true, empty: false }, src);
		},

		async getReadme(owner, repo, ref) {
			const src = source("README", `${projectPage(owner, repo)}#readme`);
			const branch = ref ?? (await defaultBranch(owner, repo));
			if (typeof branch !== "string" && !branch.ok) {
				return unavailable(branch.why, src);
			}
			const name = typeof branch === "string" ? branch : branch.value;
			const top = await call(topTreeUrl(owner, repo, name));
			if (!top.ok) return unavailable(top.why, src);
			const parsed = parse(top);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const file = pickReadme(readTreePage(parsed.value) ?? []);
			if (file === undefined) return unavailable({ reason: "not-found" }, src);
			const reply = await call(
				rawFileUrl(owner, repo, name, file),
				"text/plain",
				readmeCap,
			);
			if (!reply.ok) return unavailable(reply.why, src);
			const text: ReadmeText = { text: reply.body, truncated: reply.truncated };
			return available(text, src);
		},

		getLanguages(owner, repo) {
			const src = source("Languages", projectPage(owner, repo));
			return readFact(src, languagesUrl(owner, repo), readLanguages);
		},

		async getCommitFacts(owner, repo) {
			const src = source(
				"Commit history",
				`${projectPage(owner, repo)}/-/commits`,
			);
			let recent: CommitSummary[] = [];
			let count = 0;
			let oldest: CommitSummary | undefined;
			let complete = false;
			for (let page = 1; page <= pagesMax; page += 1) {
				const reply = await call(commitsUrl(owner, repo, page));
				if (!reply.ok) {
					// A project with no commit has none to list.
					return page === 1 && reply.status === 404
						? available({ count: 0, recent: [] }, src)
						: unavailable(reply.why, src);
				}
				const parsed = parse(reply);
				if ("why" in parsed) return unavailable(parsed.why, src);
				const list = readCommitList(parsed.value);
				if (page === 1) recent = list;
				count += list.length;
				oldest = list.at(-1) ?? oldest;
				if (!reply.headers["x-next-page"]) {
					complete = true;
					break;
				}
			}
			if (oldest === undefined) return available({ count: 0, recent }, src);
			// A history longer than the pages read is counted as far as it was read, and its oldest
			// commit is not the one that was read last.
			const facts: CommitFacts = complete
				? { count, recent, oldest: await withDetail(owner, repo, oldest) }
				: { count, recent };
			return available(facts, src);
		},

		async getCommitChange(owner, repo, commit) {
			const src = source(
				"Files of a commit",
				`${projectPage(owner, repo)}/-/commit/${commit.sha}`,
			);
			const reply = await call(commitDiffUrl(owner, repo, commit.sha));
			if (!reply.ok) return unavailable(reply.why, src);
			const parsed = parse(reply);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const files = readDiffFiles(parsed.value);
			if (files === undefined) return unavailable(notWhatAsked, src);
			const change: CommitChange = {
				sha: commit.sha,
				authoredAt: commit.authoredAt,
				subject: commit.subject,
				files,
			};
			return available(change, src);
		},

		async getChangesSince(owner, repo, branch, cut) {
			const src = source(
				"Work since an earlier submission",
				`${projectPage(owner, repo)}/-/commits/${encodeURIComponent(branch)}`,
			);
			const before = await call(commitBeforeUrl(owner, repo, branch, cut));
			if (!before.ok) return unavailable(before.why, src);
			const earlier = parse(before);
			if ("why" in earlier) return unavailable(earlier.why, src);
			const base = readCommitList(earlier.value)[0]?.sha;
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
			return available({ cut, noEarlierCommit: false, ...since }, src);
		},

		async getReleases(owner, repo) {
			const src = source("Releases", `${projectPage(owner, repo)}/-/releases`);
			const reply = await call(releasesUrl(owner, repo));
			if (!reply.ok) return unavailable(reply.why, src);
			const parsed = parse(reply);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const facts: ReleaseFacts = {
				releases: readReleases(parsed.value),
				truncated: Boolean(reply.headers["x-next-page"]),
			};
			return available(facts, src);
		},

		async getFileTexts(owner, repo, ref, paths) {
			const src = source(
				"Selected files",
				`${projectPage(owner, repo)}/-/tree/${ref}`,
			);
			const texts: FileTexts = {};
			for (const path of paths) {
				const reply = await call(
					rawFileUrl(owner, repo, ref, path),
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
			const src = source("Selected file", rawFileUrl(owner, repo, ref, path));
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
	return provider;
}
