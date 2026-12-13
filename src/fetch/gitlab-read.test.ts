// Synthetic: hand-made JSON in the shapes GitLab's REST API answers.
import { describe, expect, it } from "vitest";
import {
	countDiffLines,
	readCommitList,
	readDiffFiles,
	readLanguages,
	readProject,
	readReleases,
	readSince,
	readTreePage,
} from "./gitlab-read.ts";
import { pickReadme } from "./readme-pick.ts";

describe("readProject", () => {
	const project = {
		path_with_namespace: "group/sub/tool",
		visibility: "public",
		archived: false,
		default_branch: "main",
		description: "A small tool.",
		topics: ["cli", "rust", 3],
		star_count: 4,
		created_at: "2026-01-02T03:04:05.000Z",
		last_activity_at: "2026-02-03T00:00:00.000Z",
		web_url: "https://gitlab.com/group/sub/tool",
		license: { key: "mit", name: "MIT License" },
	};

	it("reads a project in a subgroup: the owner is the group path", () => {
		expect(readProject(project)).toEqual({
			fullName: "group/sub/tool",
			owner: "group/sub",
			name: "tool",
			private: false,
			archived: false,
			disabled: false,
			isTemplate: false,
			defaultBranch: "main",
			sizeKb: 0,
			topics: ["cli", "rust"],
			hasPages: false,
			createdAt: "2026-01-02T03:04:05.000Z",
			pushedAt: "2026-02-03T00:00:00.000Z",
			stars: 4,
			htmlUrl: "https://gitlab.com/group/sub/tool",
			description: "A small tool.",
			license: "MIT",
		});
	});

	it("names the license by its SPDX id, and leaves a license it does not know unnamed", () => {
		expect(
			readProject({ ...project, license: { key: "apache-2.0" } })?.license,
		).toBe("Apache-2.0");
		expect(
			readProject({ ...project, license: { key: "gpl-3.0" } })?.license,
		).toBe("GPL-3.0");
		expect(
			readProject({ ...project, license: { key: "other" } }),
		).not.toHaveProperty("license");
		expect(readProject({ ...project, license: null })).not.toHaveProperty(
			"license",
		);
	});

	it("takes a project that was read anonymously as public even when the answer does not say", () => {
		const { visibility: _, ...bare } = project;
		expect(readProject(bare)?.private).toBe(false);
	});

	it("keeps a fork's parent and takes a project that is not public as private", () => {
		const forked = readProject({
			...project,
			visibility: "internal",
			forked_from_project: { path_with_namespace: "upstream/tool" },
		});
		expect(forked).toMatchObject({ private: true, forkOf: "upstream/tool" });
	});

	it("takes main for a project with no branch yet, and reads nothing from what is not a project", () => {
		expect(
			readProject({ ...project, default_branch: null })?.defaultBranch,
		).toBe("main");
		expect(readProject({ message: "404 Project Not Found" })).toBeUndefined();
		expect(readProject({ path_with_namespace: "alone" })).toBeUndefined();
		expect(readProject([])).toBeUndefined();
	});
});

describe("readTreePage and pickReadme", () => {
	const page = readTreePage([
		{ path: "README.md", type: "blob" },
		{ path: "src", type: "tree" },
		{ path: "src/main.rs", type: "blob" },
		{ path: "lib/vendor", type: "commit" },
		{ path: "odd", type: "other" },
		{ type: "blob" },
		7,
	]);

	it("keeps blobs, folders and submodules, and skips what is not an entry", () => {
		expect(page).toEqual([
			{ path: "README.md", type: "blob" },
			{ path: "src", type: "tree" },
			{ path: "src/main.rs", type: "blob" },
			{ path: "lib/vendor", type: "commit" },
		]);
		expect(readTreePage({ message: "x" })).toBeUndefined();
	});

	it("picks the README at the top, Markdown first, whatever the case", () => {
		const blob = (path: string) => ({ path, type: "blob" as const });
		expect(pickReadme([blob("readme.rst"), blob("README.md")])).toBe(
			"README.md",
		);
		expect(pickReadme([blob("Readme.markdown"), blob("README.txt")])).toBe(
			"Readme.markdown",
		);
		expect(pickReadme([blob("README.adoc")])).toBe("README.adoc");
		expect(
			pickReadme([blob("docs/README.md"), blob("main.py")]),
		).toBeUndefined();
		expect(pickReadme([{ path: "README", type: "tree" }])).toBeUndefined();
	});
});

describe("readCommitList", () => {
	it("reads the title, the two dates and the hash", () => {
		expect(
			readCommitList([
				{
					id: "abc",
					title: "Add levels",
					message: "Add levels\n\nMore",
					authored_date: "2026-03-01T10:00:00.000+00:00",
					committed_date: "2026-03-02T10:00:00.000+00:00",
				},
				{
					id: "def",
					message: "No title\nbody",
					authored_date: "2026-03-05T00:00:00Z",
				},
				{ title: "no id" },
			]),
		).toEqual([
			{
				sha: "abc",
				authoredAt: "2026-03-01T10:00:00.000+00:00",
				committedAt: "2026-03-02T10:00:00.000+00:00",
				subject: "Add levels",
			},
			{
				sha: "def",
				authoredAt: "2026-03-05T00:00:00Z",
				committedAt: "2026-03-05T00:00:00Z",
				subject: "No title",
			},
		]);
		expect(readCommitList("x")).toEqual([]);
	});
});

describe("countDiffLines and readDiffFiles", () => {
	const hunk =
		"@@ -1,3 +1,4 @@\n keep\n-old one\n-old two\n+new one\n+new two\n+new three\n keep\n";

	it("counts the lines a hunk adds and removes, and not the ones it keeps", () => {
		expect(countDiffLines(hunk)).toEqual({ additions: 3, deletions: 2 });
		expect(countDiffLines("")).toEqual({ additions: 0, deletions: 0 });
	});

	it("reads each file of a diff with its counts; a file with no text (a binary one) has none", () => {
		expect(
			readDiffFiles([
				{ new_path: "src/a.py", old_path: "src/a.py", diff: hunk },
				{ new_path: "art.glb", old_path: "art.glb", diff: "" },
				{ old_path: "gone.txt", new_path: "", diff: "@@ -1 +0,0 @@\n-bye\n" },
				{ diff: "x" },
			]),
		).toEqual([
			{ path: "src/a.py", additions: 3, deletions: 2 },
			{ path: "art.glb", additions: 0, deletions: 0 },
			{ path: "gone.txt", additions: 0, deletions: 1 },
		]);
		expect(readDiffFiles({ message: "x" })).toBeUndefined();
	});
});

describe("readSince", () => {
	const commit = (id: string, date: string, title: string) => ({
		id,
		title,
		authored_date: date,
		committed_date: date,
	});

	it("reads the commits oldest first whichever way GitLab lists them, and the files", () => {
		const since = readSince({
			commits: [
				commit("c2", "2026-03-05T10:00:00Z", "Second step"),
				commit("c1", "2026-03-02T10:00:00Z", "First step"),
			],
			diffs: [{ new_path: "a.py", diff: "+x\n+y\n" }],
		});
		expect(since).toEqual({
			commits: 2,
			firstAt: "2026-03-02T10:00:00Z",
			lastAt: "2026-03-05T10:00:00Z",
			subjects: ["First step", "Second step"],
			files: [{ path: "a.py", additions: 2, deletions: 0 }],
			filesTruncated: false,
		});
	});

	it("is no commits and no files for a comparison of nothing, and nothing for another answer", () => {
		expect(readSince({ commits: [], diffs: [] })).toEqual({
			commits: 0,
			subjects: [],
			files: [],
			filesTruncated: false,
		});
		expect(readSince({ message: "x" })).toBeUndefined();
	});

	it("keeps the first hundred files and says there were more", () => {
		const diffs = Array.from({ length: 130 }, (_, i) => ({
			new_path: `f${i}.py`,
			diff: "+x\n",
		}));
		const since = readSince({ commits: [], diffs });
		expect(since?.files).toHaveLength(100);
		expect(since?.filesTruncated).toBe(true);
	});
});

describe("readReleases and readLanguages", () => {
	it("reads a release's links as its files, with no size, and leaves the source archives out", () => {
		expect(
			readReleases([
				{
					tag_name: "v1.0",
					name: "One",
					released_at: "2026-03-01T00:00:00Z",
					upcoming_release: false,
					assets: {
						sources: [{ format: "zip", url: "https://x/a.zip" }],
						links: [
							{ name: "tool-windows.exe", url: "https://x/tool.exe" },
							{ url: "https://x/y" },
						],
					},
				},
				{ name: "no tag" },
			]),
		).toEqual([
			{
				tag: "v1.0",
				name: "One",
				draft: false,
				prerelease: false,
				publishedAt: "2026-03-01T00:00:00Z",
				assets: [
					{ name: "tool-windows.exe", size: 0, contentType: "", downloads: 0 },
				],
			},
		]);
	});

	it("reads the share of each language", () => {
		expect(readLanguages({ Ruby: 66.7, Odd: "x" })).toEqual({ Ruby: 66.7 });
		expect(readLanguages([])).toBeUndefined();
	});
});
