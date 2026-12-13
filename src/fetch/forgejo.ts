import type { Fact, Why } from "../model/fact.ts";
import type {
	ChangedFile,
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
	readLanguages,
	readReleases,
	readRepo,
	readSince,
	readTreePage,
} from "./forgejo-read.ts";
import {
	commitDiffUrl,
	commitsUrl,
	compareUrl,
	forgejoApi,
	languagesUrl,
	rawFileUrl,
	releasesUrl,
	repoPage,
	repoUrl,
	topTreeUrl,
	treeUrl,
} from "./forgejo-urls.ts";
import { ietfRateLimit } from "./ietf-rate-limit.ts";
import type { RepoProvider } from "./provider.ts";
import { pickReadme } from "./readme-pick.ts";
import type { Transport } from "./transport.ts";
import { parseUnifiedDiff } from "./unified-diff.ts";

const readmeCap = 1024 * 1024;
const fileCap = 256 * 1024;
const spreadsheetCap = 2 * 1024 * 1024;
/** A commit's diff is read to this size: a bigger one is a vendored file or a generated one, not a step. */
const diffCap = 2 * 1024 * 1024;
/** A tree or a history is read to this many pages and then counted as cut. */
const pagesMax = 30;
const pageSize = 100;

export type ForgejoClientOptions = {
	/** The clock, for `readAt` and for the seconds of a rate limit (tests fix it). */
	now?: () => Date;
};

/**
 * The Forgejo client (codeberg.org, anonymous): the reads every host has, from its REST API. It sends
 * its rate limit in the IETF form. A commit's files and their line counts are read from its unified
 * diff, one request each. Nothing throws.
 */
export function forgejoClient(
	transport: Transport,
	options: ForgejoClientOptions = {},
): RepoProvider {
	const core = apiCore(transport, {
		hostName: "Codeberg",
		apiBase: forgejoApi,
		readRateLimit: ietfRateLimit,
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

	/** The files of a commit with their line counts, from its diff. */
	async function diffFiles(
		owner: string,
		repo: string,
		sha: string,
	): Promise<{ files: ChangedFile[] } | { why: Why }> {
		const reply = await call(
			commitDiffUrl(owner, repo, sha),
			"text/plain",
			diffCap,
		);
		if (!reply.ok) return { why: reply.why };
		if (reply.truncated) return { why: { reason: "too-large" } as const };
		return { files: parseUnifiedDiff(reply.body) };
	}

	const provider: RepoProvider = {
		rateLimit: core.rateLimit,

		async getRepo(owner, repo) {
			const src = source("Codeberg repository", repoPage(owner, repo));
			const fact = await readFact(src, repoUrl(owner, repo), readRepo);
			if (!fact.ok) return fact;
			const asked = `${owner}/${repo}`;
			return fact.value.fullName.toLowerCase() === asked.toLowerCase()
				? fact
				: available({ ...fact.value, movedFrom: asked }, src);
		},

		async getTree(owner, repo, ref) {
			const src = source(
				"Files in the repository",
				`${repoPage(owner, repo)}/src/branch/${ref}`,
			);
			const entries: TreeEntry[] = [];
			for (let page = 1; page <= pagesMax; page += 1) {
				const reply = await call(treeUrl(owner, repo, ref, page));
				if (!reply.ok) {
					// A repository with no commit has no branch to list.
					return page === 1 && (reply.status === 404 || reply.status === 409)
						? available({ entries: [], truncated: false, empty: true }, src)
						: unavailable(reply.why, src);
				}
				const parsed = parse(reply);
				if ("why" in parsed) return unavailable(parsed.why, src);
				const found = readTreePage(parsed.value);
				if (found === undefined) return unavailable(notWhatAsked, src);
				entries.push(...found.entries);
				if (!found.more) {
					const done: TreeFacts = { entries, truncated: false, empty: false };
					return available(done, src);
				}
			}
			return available({ entries, truncated: true, empty: false }, src);
		},

		async getReadme(owner, repo, ref) {
			const src = source("README", `${repoPage(owner, repo)}#readme`);
			const branch = ref ?? (await defaultBranch(owner, repo));
			if (typeof branch !== "string" && !branch.ok) {
				return unavailable(branch.why, src);
			}
			const name = typeof branch === "string" ? branch : branch.value;
			const top = await call(topTreeUrl(owner, repo, name));
			if (!top.ok) return unavailable(top.why, src);
			const parsed = parse(top);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const file = pickReadme(readTreePage(parsed.value)?.entries ?? []);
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
			const src = source("Languages", repoPage(owner, repo));
			return readFact(src, languagesUrl(owner, repo), readLanguages);
		},

		async getCommitFacts(owner, repo) {
			const src = source("Commit history", `${repoPage(owner, repo)}/commits`);
			const first = await call(commitsUrl(owner, repo, 1));
			if (!first.ok) {
				// A repository with no commit has none to list.
				return first.status === 404 || first.status === 409
					? available({ count: 0, recent: [] }, src)
					: unavailable(first.why, src);
			}
			const parsed = parse(first);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const recent = readCommitList(parsed.value);
			let oldest: CommitSummary | undefined = recent.at(-1);
			if (oldest === undefined) return available({ count: 0, recent }, src);
			// Forgejo counts the commits for a person: one request, and the last page holds the oldest.
			// A page holds as many as Forgejo allows (50 on codeberg.org, whatever `limit` asks), which is
			// how many the first one returned when there are more.
			const total = Number(first.headers["x-total-count"]);
			const count = Number.isFinite(total) && total > 0 ? total : recent.length;
			const lastPage = Math.ceil(count / recent.length);
			if (lastPage > 1) {
				const last = await call(commitsUrl(owner, repo, lastPage));
				if (!last.ok) return unavailable(last.why, src);
				const lastParsed = parse(last);
				if ("why" in lastParsed) return unavailable(lastParsed.why, src);
				oldest = readCommitList(lastParsed.value).at(-1) ?? oldest;
			}
			const detail = await diffFiles(owner, repo, oldest.sha);
			const withDetail: NonNullable<CommitFacts["oldest"]> =
				"files" in detail
					? { ...oldest, filesChanged: detail.files.length }
					: { ...oldest, detailUnavailable: detail.why };
			return available({ count, recent, oldest: withDetail }, src);
		},

		async getCommitChange(owner, repo, commit) {
			const src = source(
				"Files of a commit",
				`${repoPage(owner, repo)}/commit/${commit.sha}`,
			);
			const detail = await diffFiles(owner, repo, commit.sha);
			if (!("files" in detail)) return unavailable(detail.why, src);
			const change: CommitChange = {
				sha: commit.sha,
				authoredAt: commit.authoredAt,
				subject: commit.subject,
				files: detail.files,
			};
			return available(change, src);
		},

		async getChangesSince(owner, repo, branch, cut) {
			const src = source(
				"Work since an earlier submission",
				`${repoPage(owner, repo)}/commits/branch/${encodeURIComponent(branch)}`,
			);
			// Forgejo cannot list the commits up to a date, so the history is read, newest first, to the
			// first commit made on or before the cut.
			const cutTime = Date.parse(cut);
			let base: string | undefined;
			let exhausted = false;
			let seen = 0;
			for (let page = 1; page <= pagesMax && base === undefined; page += 1) {
				const reply = await call(commitsUrl(owner, repo, page));
				if (!reply.ok) return unavailable(reply.why, src);
				const parsed = parse(reply);
				if ("why" in parsed) return unavailable(parsed.why, src);
				const listed = readCommitList(parsed.value);
				base = listed.find(
					(commit) => Date.parse(commit.committedAt) <= cutTime,
				)?.sha;
				seen += listed.length;
				// The count says when the history ends; without it, a page with fewer than were asked for does.
				const total = Number(reply.headers["x-total-count"]);
				exhausted =
					listed.length === 0 ||
					(Number.isFinite(total) && total > 0
						? seen >= total
						: listed.length < pageSize);
				if (exhausted) break;
			}
			if (base === undefined) {
				if (!exhausted) return unavailable({ reason: "too-large" }, src);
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
			const src = source("Releases", `${repoPage(owner, repo)}/releases`);
			const reply = await call(releasesUrl(owner, repo));
			if (!reply.ok) return unavailable(reply.why, src);
			const parsed = parse(reply);
			if ("why" in parsed) return unavailable(parsed.why, src);
			const total = Number(reply.headers["x-total-count"]);
			const facts: ReleaseFacts = {
				releases: readReleases(parsed.value),
				truncated: Number.isFinite(total) && total > pageSize,
			};
			return available(facts, src);
		},

		async getFileTexts(owner, repo, ref, paths) {
			const src = source(
				"Selected files",
				`${repoPage(owner, repo)}/src/branch/${ref}`,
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
