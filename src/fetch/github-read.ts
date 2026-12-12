import type {
	CommitSummary,
	PullFacts,
	ReleaseSummary,
	RepoFacts,
	TreeEntry,
	TreeFacts,
} from "../model/github.ts";

/**
 * Tolerant readers: GitHub's answers hold far more than shipshape uses, so each reader takes only
 * the fields a rule needs and falls back to an empty value for one that is missing or odd. A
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

export function readRepo(json: unknown): RepoFacts | undefined {
	const repo = asObject(json);
	const fullName = textOf(repo, "full_name");
	if (!repo || !fullName) return undefined;
	const [owner = "", name = ""] = fullName.split("/");
	const parent = textOf(asObject(repo.parent), "full_name");
	const template = textOf(asObject(repo.template_repository), "full_name");
	const facts: RepoFacts = {
		fullName,
		owner,
		name,
		private: repo.private === true,
		archived: repo.archived === true,
		disabled: repo.disabled === true,
		isTemplate: repo.is_template === true,
		defaultBranch: textOf(repo, "default_branch") ?? "main",
		sizeKb: asNumber(repo.size),
		topics: asList(repo.topics).filter(
			(topic): topic is string => typeof topic === "string",
		),
		hasPages: repo.has_pages === true,
		createdAt: textOf(repo, "created_at") ?? "",
		pushedAt: textOf(repo, "pushed_at") ?? "",
		stars: asNumber(repo.stargazers_count),
		htmlUrl: textOf(repo, "html_url") ?? `https://github.com/${fullName}`,
	};
	if (repo.fork === true && parent) facts.forkOf = parent;
	if (template) facts.templateOf = template;
	const license = textOf(asObject(repo.license), "spdx_id");
	if (license && license !== "NOASSERTION") facts.license = license;
	const description = textOf(repo, "description");
	if (description) facts.description = description;
	const homepage = textOf(repo, "homepage");
	if (homepage) facts.homepage = homepage;
	const language = textOf(repo, "language");
	if (language) facts.language = language;
	return facts;
}

const treeTypes = ["blob", "tree", "commit"] as const;

export function readTree(json: unknown): TreeFacts | undefined {
	const tree = asObject(json);
	if (!tree || !Array.isArray(tree.tree)) return undefined;
	const entries: TreeEntry[] = [];
	for (const item of tree.tree) {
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
	return { entries, truncated: tree.truncated === true, empty: false };
}

export function readCommit(json: unknown): CommitSummary | undefined {
	const item = asObject(json);
	const sha = textOf(item, "sha");
	const commit = asObject(item?.commit);
	if (!sha || !commit) return undefined;
	const authoredAt = textOf(asObject(commit.author), "date") ?? "";
	const committedAt = textOf(asObject(commit.committer), "date") ?? authoredAt;
	const subject = (textOf(commit, "message") ?? "").split("\n")[0] ?? "";
	return { sha, authoredAt, committedAt, subject };
}

export function readCommitList(json: unknown): CommitSummary[] {
	return asList(json).flatMap((item) => readCommit(item) ?? []);
}

/** How many files a commit's detail lists. */
export function readCommitFileCount(json: unknown): number | undefined {
	const files = asObject(json)?.files;
	return Array.isArray(files) ? files.length : undefined;
}

export function readReleases(json: unknown): ReleaseSummary[] {
	return asList(json).flatMap((item) => {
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
						contentType: textOf(asset, "content_type") ?? "",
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

export function readPull(json: unknown): PullFacts | undefined {
	const pull = asObject(json);
	const number = pull?.number;
	if (!pull || typeof number !== "number") return undefined;
	const baseRepo =
		textOf(asObject(asObject(pull.base)?.repo), "full_name") ?? "";
	return {
		number,
		title: textOf(pull, "title") ?? "",
		body: typeof pull.body === "string" ? pull.body : "",
		state: pull.state === "open" ? "open" : "closed",
		merged: pull.merged === true,
		draft: pull.draft === true,
		baseRepo,
		changedFiles: asNumber(pull.changed_files),
		commits: asNumber(pull.commits),
		htmlUrl: textOf(pull, "html_url") ?? "",
	};
}

export function readPullFilePaths(json: unknown): string[] {
	return asList(json).flatMap(
		(item) => textOf(asObject(item), "filename") ?? [],
	);
}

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

/** The pages named by a `Link` header: `rel="next"` and `rel="last"`. */
export function linkPages(link: string | undefined): {
	next?: number;
	last?: number;
} {
	const pages: { next?: number; last?: number } = {};
	for (const part of (link ?? "").split(/,\s*(?=<)/)) {
		const match = /^<([^>]*)>\s*;\s*rel="(next|last)"/.exec(part.trim());
		const page = Number(/[?&]page=(\d+)/.exec(match?.[1] ?? "")?.[1]);
		if (match && Number.isInteger(page) && page > 0) {
			pages[match[2] as "next" | "last"] = page;
		}
	}
	return pages;
}
