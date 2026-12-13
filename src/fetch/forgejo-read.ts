import type {
	ChangedFile,
	CommitSummary,
	ReleaseSummary,
	RepoFacts,
	SinceFacts,
	TreeEntry,
} from "../model/github.ts";

/**
 * Tolerant readers for Forgejo's answers (codeberg.org), in the way of `github-read.ts`: each takes
 * only the fields a rule needs and falls back to an empty value for one that is missing or odd. A
 * reader returns nothing when the answer is not the kind of object it expected at all.
 */

type Json = Record<string, unknown>;

function asObject(value: unknown): Json | undefined {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Json)
		: undefined;
}

const asList = (value: unknown): unknown[] =>
	Array.isArray(value) ? value : [];
const asText = (value: unknown): string | undefined =>
	typeof value === "string" && value !== "" ? value : undefined;
const asNumber = (value: unknown): number =>
	typeof value === "number" ? value : 0;

function textOf(object: Json | undefined, key: string): string | undefined {
	return asText(object?.[key]);
}

/**
 * The repository. Forgejo's answer has no license (it is read from the license file's text, as for a
 * license a host cannot name) and no pages flag; a repository that was read anonymously is public.
 */
export function readRepo(json: unknown): RepoFacts | undefined {
	const repo = asObject(json);
	const fullName = textOf(repo, "full_name");
	if (!repo || !fullName) return undefined;
	const [owner = "", name = ""] = fullName.split("/");
	if (owner === "" || name === "") return undefined;
	const facts: RepoFacts = {
		fullName,
		owner,
		name,
		private: repo.private === true,
		archived: repo.archived === true,
		disabled: false,
		isTemplate: repo.template === true,
		defaultBranch: textOf(repo, "default_branch") ?? "main",
		sizeKb: asNumber(repo.size),
		topics: asList(repo.topics).filter(
			(topic): topic is string => typeof topic === "string",
		),
		hasPages: false,
		createdAt: textOf(repo, "created_at") ?? "",
		pushedAt: textOf(repo, "updated_at") ?? "",
		stars: asNumber(repo.stars_count),
		htmlUrl: textOf(repo, "html_url") ?? `https://codeberg.org/${fullName}`,
	};
	const parent = textOf(asObject(repo.parent), "full_name");
	if (repo.fork === true && parent) facts.forkOf = parent;
	const description = textOf(repo, "description");
	if (description) facts.description = description;
	const homepage = textOf(repo, "website");
	if (homepage) facts.homepage = homepage;
	const language = textOf(repo, "language");
	if (language) facts.language = language;
	return facts;
}

const treeTypes = ["blob", "tree", "commit"] as const;

/** One page of a tree: the entries it lists, and whether the host says there are more pages. */
export function readTreePage(
	json: unknown,
): { entries: TreeEntry[]; more: boolean } | undefined {
	const page = asObject(json);
	if (!page || !Array.isArray(page.tree)) return undefined;
	const entries: TreeEntry[] = [];
	for (const item of page.tree) {
		const entry = asObject(item);
		const path = textOf(entry, "path");
		const type = treeTypes.find((candidate) => candidate === entry?.type);
		if (!entry || !path || !type) continue;
		entries.push(
			typeof entry.size === "number"
				? { path, type, size: entry.size }
				: { path, type },
		);
	}
	return { entries, more: page.truncated === true };
}

export function readCommitList(json: unknown): CommitSummary[] {
	return asList(json).flatMap((item): CommitSummary[] => {
		const entry = asObject(item);
		const sha = textOf(entry, "sha");
		const commit = asObject(entry?.commit);
		if (!sha || !commit) return [];
		const authoredAt =
			textOf(asObject(commit.author), "date") ?? textOf(entry, "created") ?? "";
		return [
			{
				sha,
				authoredAt,
				committedAt: textOf(asObject(commit.committer), "date") ?? authoredAt,
				subject: (textOf(commit, "message") ?? "").split("\n")[0] ?? "",
			},
		];
	});
}

const subjectsKept = 10;

/**
 * A comparison of a commit with a branch (`GET .../compare`): what is new since that commit. It lists
 * the files by name and status only, so no file has a line count (`linesKnown: false`).
 */
export function readSince(
	json: unknown,
): Omit<SinceFacts, "cut" | "noEarlierCommit"> | undefined {
	const compare = asObject(json);
	if (!compare || !Array.isArray(compare.files)) return undefined;
	const listed = readCommitList(compare.commits).sort((a, b) =>
		a.authoredAt.localeCompare(b.authoredAt),
	);
	// Forgejo lists a file once for each commit that changed it (seen on a real project: one file
	// eight times), not the net change GitHub lists, so each path is kept once.
	const paths = new Set(
		asList(compare.files).flatMap((item) => {
			const path = textOf(asObject(item), "filename");
			return path ? [path] : [];
		}),
	);
	const files: ChangedFile[] = [...paths].map((path) => ({
		path,
		additions: 0,
		deletions: 0,
	}));
	const total = Math.max(asNumber(compare.total_commits), listed.length);
	const first = listed[0]?.authoredAt;
	const last = listed.at(-1)?.authoredAt;
	return {
		commits: total,
		...(first ? { firstAt: first } : {}),
		...(last && listed.length === total ? { lastAt: last } : {}),
		subjects: listed.slice(0, subjectsKept).map((commit) => commit.subject),
		files: files.slice(0, 100),
		filesTruncated: files.length > 100,
		linesKnown: false,
	};
}

export function readReleases(json: unknown): ReleaseSummary[] {
	return asList(json).flatMap((item): ReleaseSummary[] => {
		const release = asObject(item);
		const tag = textOf(release, "tag_name");
		if (!release || !tag) return [];
		const summary: ReleaseSummary = {
			tag,
			draft: release.draft === true,
			prerelease: release.prerelease === true,
			assets: asList(release.assets).flatMap((raw) => {
				const asset = asObject(raw);
				const name = textOf(asset, "name");
				if (!asset || !name) return [];
				return [
					{
						name,
						size: asNumber(asset.size),
						contentType: "",
						downloads: asNumber(asset.download_count),
					},
				];
			}),
		};
		const title = textOf(release, "name");
		if (title) summary.name = title;
		const publishedAt = textOf(release, "published_at");
		if (publishedAt) summary.publishedAt = publishedAt;
		return [summary];
	});
}

/** The size of each language in bytes, as Forgejo gives them. */
export function readLanguages(
	json: unknown,
): Record<string, number> | undefined {
	const languages = asObject(json);
	if (!languages) return undefined;
	const bytes: Record<string, number> = {};
	for (const [name, count] of Object.entries(languages)) {
		if (typeof count === "number") bytes[name] = count;
	}
	return bytes;
}
