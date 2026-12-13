import type {
	ChangedFile,
	CommitSummary,
	ReleaseSummary,
	RepoFacts,
	SinceFacts,
	TreeEntry,
} from "../model/github.ts";

/**
 * Tolerant readers for GitLab's answers, in the way of `github-read.ts`: each takes only the fields a
 * rule needs and falls back to an empty value for one that is missing or odd. A reader returns nothing
 * when the answer is not the kind of object it expected at all.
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

function textOf(object: Json | undefined, key: string): string | undefined {
	return asText(object?.[key]);
}

/** GitLab names a license by a lower-case key; the ones with an SPDX id the license rules know. */
const spdxIds: Record<string, string> = {
	"0bsd": "0BSD",
	"agpl-3.0": "AGPL-3.0",
	"apache-2.0": "Apache-2.0",
	"artistic-2.0": "Artistic-2.0",
	"bsd-2-clause": "BSD-2-Clause",
	"bsd-3-clause": "BSD-3-Clause",
	"bsl-1.0": "BSL-1.0",
	"cc-by-4.0": "CC-BY-4.0",
	"cc-by-sa-4.0": "CC-BY-SA-4.0",
	"cc0-1.0": "CC0-1.0",
	"epl-2.0": "EPL-2.0",
	"eupl-1.2": "EUPL-1.2",
	"gpl-2.0": "GPL-2.0",
	"gpl-3.0": "GPL-3.0",
	isc: "ISC",
	"lgpl-2.1": "LGPL-2.1",
	"lgpl-3.0": "LGPL-3.0",
	mit: "MIT",
	"mpl-2.0": "MPL-2.0",
	unlicense: "Unlicense",
	wtfpl: "WTFPL",
	zlib: "Zlib",
};

export function readProject(json: unknown): RepoFacts | undefined {
	const project = asObject(json);
	const fullName = textOf(project, "path_with_namespace");
	if (!project || !fullName) return undefined;
	const slash = fullName.lastIndexOf("/");
	if (slash < 1) return undefined;
	const owner = fullName.slice(0, slash);
	const name = fullName.slice(slash + 1);
	if (owner === "" || name === "") return undefined;
	const facts: RepoFacts = {
		fullName,
		owner,
		name,
		// A project an anonymous visitor can read is public; a private one is not found at all, so
		// only an answer that says otherwise (a field this reader has not seen) is taken as not public.
		private:
			project.visibility === "private" || project.visibility === "internal",
		archived: project.archived === true,
		disabled: false,
		isTemplate: false,
		defaultBranch: textOf(project, "default_branch") ?? "main",
		// GitLab gives a project's size only to its members.
		sizeKb: 0,
		topics: asList(project.topics).filter(
			(topic): topic is string => typeof topic === "string",
		),
		hasPages: false,
		createdAt: textOf(project, "created_at") ?? "",
		pushedAt: textOf(project, "last_activity_at") ?? "",
		stars: typeof project.star_count === "number" ? project.star_count : 0,
		htmlUrl: textOf(project, "web_url") ?? `https://gitlab.com/${fullName}`,
	};
	const parent = textOf(
		asObject(project.forked_from_project),
		"path_with_namespace",
	);
	if (parent) facts.forkOf = parent;
	const license = spdxIds[textOf(asObject(project.license), "key") ?? ""];
	if (license) facts.license = license;
	const description = textOf(project, "description");
	if (description) facts.description = description;
	return facts;
}

const treeTypes = ["blob", "tree", "commit"] as const;

/** One page of a tree: the entries it lists. */
export function readTreePage(json: unknown): TreeEntry[] | undefined {
	if (!Array.isArray(json)) return undefined;
	const entries: TreeEntry[] = [];
	for (const item of json) {
		const entry = asObject(item);
		const path = textOf(entry, "path");
		const type = treeTypes.find((candidate) => candidate === entry?.type);
		if (path && type) entries.push({ path, type });
	}
	return entries;
}

/** The name of the README among the files of a folder, the way a person would pick: Markdown first. */
export function pickReadme(entries: readonly TreeEntry[]): string | undefined {
	const order = [
		"readme.md",
		"readme.markdown",
		"readme.rst",
		"readme.txt",
		"readme",
	];
	const files = entries.filter(
		(entry) => entry.type === "blob" && !entry.path.includes("/"),
	);
	for (const wanted of order) {
		const found = files.find((entry) => entry.path.toLowerCase() === wanted);
		if (found) return found.path;
	}
	return files.find((entry) => /^readme(\.|$)/i.test(entry.path))?.path;
}

export function readCommitList(json: unknown): CommitSummary[] {
	return asList(json).flatMap((item): CommitSummary[] => {
		const commit = asObject(item);
		const sha = textOf(commit, "id");
		if (!commit || !sha) return [];
		const authoredAt = textOf(commit, "authored_date") ?? "";
		return [
			{
				sha,
				authoredAt,
				committedAt: textOf(commit, "committed_date") ?? authoredAt,
				subject:
					(textOf(commit, "title") ?? textOf(commit, "message") ?? "").split(
						"\n",
					)[0] ?? "",
			},
		];
	});
}

/** Lines a unified diff adds and removes (its hunks only: GitLab sends no file header lines). */
export function countDiffLines(diff: string): {
	additions: number;
	deletions: number;
} {
	let additions = 0;
	let deletions = 0;
	for (const line of diff.split("\n")) {
		if (line.startsWith("+")) additions += 1;
		else if (line.startsWith("-")) deletions += 1;
	}
	return { additions, deletions };
}

/** The files of a list of diffs (a commit's, or a comparison's), each with the lines it added and removed. */
export function readDiffFiles(json: unknown): ChangedFile[] | undefined {
	if (!Array.isArray(json)) return undefined;
	return json.flatMap((item): ChangedFile[] => {
		const diff = asObject(item);
		const path = textOf(diff, "new_path") ?? textOf(diff, "old_path");
		if (!diff || !path) return [];
		return [
			{
				path,
				...countDiffLines(typeof diff.diff === "string" ? diff.diff : ""),
			},
		];
	});
}

const subjectsKept = 10;

/** A comparison of a commit with a branch (`GET .../compare`): what is new since that commit. */
export function readSince(
	json: unknown,
): Omit<SinceFacts, "cut" | "noEarlierCommit"> | undefined {
	const compare = asObject(json);
	const files = readDiffFiles(compare?.diffs);
	if (!compare || files === undefined) return undefined;
	// Oldest first, whichever way GitLab lists them.
	const listed = readCommitList(compare.commits).sort((a, b) =>
		a.authoredAt.localeCompare(b.authoredAt),
	);
	const first = listed[0]?.authoredAt;
	const last = listed.at(-1)?.authoredAt;
	return {
		commits: listed.length,
		...(first ? { firstAt: first } : {}),
		...(last ? { lastAt: last } : {}),
		subjects: listed.slice(0, subjectsKept).map((commit) => commit.subject),
		files: files.slice(0, 100),
		filesTruncated: files.length > 100,
	};
}

/**
 * The releases of a project. GitLab's release assets are links (a package, a build somewhere else),
 * with no size or download count, so those are 0; the automatic source archives are left out, as on GitHub.
 */
export function readReleases(json: unknown): ReleaseSummary[] {
	return asList(json).flatMap((item): ReleaseSummary[] => {
		const release = asObject(item);
		const tag = textOf(release, "tag_name");
		if (!release || !tag) return [];
		const links = asList(asObject(release.assets)?.links);
		const summary: ReleaseSummary = {
			tag,
			draft: false,
			prerelease: release.upcoming_release === true,
			assets: links.flatMap((raw) => {
				const link = asObject(raw);
				const name = textOf(link, "name");
				return name ? [{ name, size: 0, contentType: "", downloads: 0 }] : [];
			}),
		};
		const title = textOf(release, "name");
		if (title) summary.name = title;
		const publishedAt = textOf(release, "released_at");
		if (publishedAt) summary.publishedAt = publishedAt;
		return [summary];
	});
}

/** The share of each language, as GitLab gives them. */
export function readLanguages(
	json: unknown,
): Record<string, number> | undefined {
	const languages = asObject(json);
	if (!languages) return undefined;
	const shares: Record<string, number> = {};
	for (const [name, share] of Object.entries(languages)) {
		if (typeof share === "number") shares[name] = share;
	}
	return shares;
}
