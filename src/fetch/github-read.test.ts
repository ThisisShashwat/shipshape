// "Recorded" tests read the committed fixtures; "synthetic" tests use hand-made JSON for the shapes
// that real repositories rarely show.
import { describe, expect, it } from "vitest";
import { fixtureFolder, loadFixture } from "./fixture-disk.ts";
import {
	linkPages,
	readCommit,
	readCommitFileCount,
	readCommitList,
	readLanguages,
	readPull,
	readPullFilePaths,
	readReleases,
	readRepo,
	readTree,
} from "./github-read.ts";
import { commitsUrl, commitUrl, repoUrl, treeUrl } from "./github-urls.ts";

async function recordedJson(
	slug: string,
	url: (owner: string, repo: string) => string,
): Promise<unknown> {
	const [owner = "", repo = ""] = slug.split("__");
	const result = await (await loadFixture(fixtureFolder(slug))).get(
		url(owner, repo),
	);
	if (!result.readable) throw new Error("fixture not readable");
	return JSON.parse(result.body);
}

describe("readRepo (recorded)", () => {
	it.each([
		[
			"Durburz__interphase",
			"Durburz/interphase",
			"master",
			211,
			"a mitosis clone with more keys!!1eleven",
		],
		[
			"pod4g__hiper",
			"pod4g/hiper",
			"master",
			47,
			"🚀 A statistical analysis tool for performance testing ",
		],
		[
			"ramazancetinkaya__snake-game",
			"ramazancetinkaya/snake-game",
			"main",
			85,
			undefined,
		],
	])("%s", async (slug, fullName, branch, size, description) => {
		const repo = readRepo(await recordedJson(slug, repoUrl));
		expect(repo).toMatchObject({
			fullName,
			defaultBranch: branch,
			sizeKb: size,
			license: "MIT",
			private: false,
			archived: false,
			disabled: false,
			isTemplate: false,
		});
		expect(repo?.forkOf).toBeUndefined();
		expect(repo?.owner).toBe(fullName.split("/")[0]);
		if (description !== undefined) expect(repo?.description).toBe(description);
	});
});

describe("readRepo (synthetic)", () => {
	const base = { full_name: "a/b", default_branch: "dev", size: 3 };

	it("reads a fork, a template origin and the SPDX id", () => {
		const repo = readRepo({
			...base,
			fork: true,
			parent: { full_name: "x/y" },
			template_repository: { full_name: "t/u" },
			license: { spdx_id: "Apache-2.0" },
			topics: ["game", 7, "hackathon"],
			homepage: "https://example.com",
			language: "TypeScript",
			has_pages: true,
			is_template: true,
			archived: true,
			private: true,
			disabled: true,
		});
		expect(repo).toMatchObject({
			forkOf: "x/y",
			templateOf: "t/u",
			license: "Apache-2.0",
			topics: ["game", "hackathon"],
			homepage: "https://example.com",
			language: "TypeScript",
			hasPages: true,
			isTemplate: true,
			archived: true,
			private: true,
			disabled: true,
			defaultBranch: "dev",
		});
	});

	it("leaves out a license GitHub could not name, an empty description and a parent of a non-fork", () => {
		const repo = readRepo({
			...base,
			license: { spdx_id: "NOASSERTION" },
			description: "",
			parent: { full_name: "x/y" },
		});
		expect(repo?.license).toBeUndefined();
		expect(repo?.description).toBeUndefined();
		expect(repo?.forkOf).toBeUndefined();
		expect(readRepo({ ...base, license: null })?.license).toBeUndefined();
	});

	it("falls back for odd fields and refuses what is not a repository", () => {
		expect(readRepo({ full_name: "a/b" })).toMatchObject({
			defaultBranch: "main",
			sizeKb: 0,
			topics: [],
		});
		for (const bad of [null, [], "x", 3, {}, { full_name: "" }])
			expect(readRepo(bad)).toBeUndefined();
	});
});

describe("readTree", () => {
	it.each([
		[
			"Durburz__interphase",
			13,
			[".gitmodules", "interphase.kicad_pcb", "interphase.sch"],
		],
		["pod4g__hiper", 23, ["bin/index.js", "package.json", "src/cli/index.js"]],
		[
			"ramazancetinkaya__snake-game",
			7,
			["index.html", "css/style.css", "js/app.js"],
		],
	])("reads the recorded tree of %s", async (slug, count, paths) => {
		const repo = readRepo(await recordedJson(slug, repoUrl));
		const tree = readTree(
			await recordedJson(slug, (owner, name) =>
				treeUrl(owner, name, repo?.defaultBranch ?? ""),
			),
		);
		expect(tree?.entries).toHaveLength(count);
		expect(tree?.truncated).toBe(false);
		expect(tree?.empty).toBe(false);
		for (const path of paths)
			expect(tree?.entries.map((entry) => entry.path)).toContain(path);
	});

	it("tells files, folders and submodules apart, keeps sizes, and skips odd entries", () => {
		const tree = readTree({
			truncated: true,
			tree: [
				{ path: "a.txt", type: "blob", size: 10 },
				{ path: "dir", type: "tree" },
				{ path: "vendor/lib", type: "commit" },
				{ path: "", type: "blob" },
				{ path: "x", type: "symlink" },
				"junk",
			],
		});
		expect(tree).toEqual({
			entries: [
				{ path: "a.txt", type: "blob", size: 10 },
				{ path: "dir", type: "tree" },
				{ path: "vendor/lib", type: "commit" },
			],
			truncated: true,
			empty: false,
		});
	});

	it("refuses an answer that is not a tree", () => {
		for (const bad of [null, {}, { tree: "x" }, []])
			expect(readTree(bad)).toBeUndefined();
	});
});

describe("commits", () => {
	it.each([
		["Durburz__interphase", 24],
		["pod4g__hiper", 42],
		["ramazancetinkaya__snake-game", 33],
	])(
		"reads the recorded first page of %s: %i commits, newest first",
		async (slug, count) => {
			const commits = readCommitList(
				await recordedJson(slug, (owner, repo) => commitsUrl(owner, repo)),
			);
			expect(commits).toHaveLength(count);
			const first = commits[0];
			expect(first?.sha).toMatch(/^[0-9a-f]{40}$/);
			expect(Date.parse(first?.authoredAt ?? "")).not.toBeNaN();
			expect(
				(commits.at(-1)?.authoredAt ?? "") <= (first?.authoredAt ?? ""),
			).toBe(true);
		},
	);

	it("takes the first line of the message and falls back from a missing committer date", () => {
		expect(
			readCommit({
				sha: "abc",
				commit: {
					author: { date: "2020-01-02T00:00:00Z" },
					message: "Add a thing\n\nLong body",
				},
			}),
		).toEqual({
			sha: "abc",
			authoredAt: "2020-01-02T00:00:00Z",
			committedAt: "2020-01-02T00:00:00Z",
			subject: "Add a thing",
		});
	});

	it("skips what is not a commit", () => {
		expect(readCommit({ commit: {} })).toBeUndefined();
		expect(readCommit({ sha: "abc" })).toBeUndefined();
		expect(
			readCommitList([{ sha: "a", commit: { message: "m" } }, 3, null]),
		).toHaveLength(1);
		expect(readCommitList("x")).toEqual([]);
	});

	it("counts the files of a commit's detail", async () => {
		const fixture = await loadFixture(fixtureFolder("pod4g__hiper"));
		const sha = "0e169a854e40b0977829a816b7adadb611217ca4";
		const detail = await fixture.get(commitUrl("pod4g", "hiper", sha));
		if (!detail.readable) throw new Error("fixture not readable");
		expect(readCommitFileCount(JSON.parse(detail.body))).toBeGreaterThan(0);
		expect(readCommitFileCount({})).toBeUndefined();
	});
});

describe("readReleases", () => {
	it("reads none from an empty list", async () => {
		expect(readReleases([])).toEqual([]);
	});

	it("reads tags, assets and flags, and skips odd entries", () => {
		const releases = readReleases([
			{
				tag_name: "v1.0.0",
				name: "First",
				draft: false,
				prerelease: true,
				published_at: "2026-01-01T00:00:00Z",
				assets: [
					{
						name: "app.exe",
						size: 5,
						content_type: "application/octet-stream",
						download_count: 9,
					},
					{ size: 1 },
				],
			},
			{ tag_name: "v0.1.0" },
			{ name: "no tag" },
			7,
		]);
		expect(releases).toEqual([
			{
				tag: "v1.0.0",
				name: "First",
				draft: false,
				prerelease: true,
				publishedAt: "2026-01-01T00:00:00Z",
				assets: [
					{
						name: "app.exe",
						size: 5,
						contentType: "application/octet-stream",
						downloads: 9,
					},
				],
			},
			{ tag: "v0.1.0", draft: false, prerelease: false, assets: [] },
		]);
	});
});

describe("pull requests", () => {
	it("reads a pull request", () => {
		expect(
			readPull({
				number: 7,
				title: "Fix it",
				body: "Does the thing",
				state: "open",
				merged: false,
				draft: true,
				base: { repo: { full_name: "o/r" } },
				changed_files: 3,
				commits: 2,
				html_url: "https://github.com/o/r/pull/7",
			}),
		).toEqual({
			number: 7,
			title: "Fix it",
			body: "Does the thing",
			state: "open",
			merged: false,
			draft: true,
			baseRepo: "o/r",
			changedFiles: 3,
			commits: 2,
			htmlUrl: "https://github.com/o/r/pull/7",
		});
	});

	it("reads a merged, closed pull request with no body and refuses a non-pull", () => {
		expect(
			readPull({ number: 1, state: "closed", merged: true, body: null }),
		).toMatchObject({
			state: "closed",
			merged: true,
			body: "",
		});
		expect(readPull({})).toBeUndefined();
		expect(readPull(null)).toBeUndefined();
	});

	it("reads the paths of the changed files", () => {
		expect(
			readPullFilePaths([
				{ filename: "a.txt" },
				{ filename: "src/b.ts" },
				{},
				5,
			]),
		).toEqual(["a.txt", "src/b.ts"]);
		expect(readPullFilePaths({})).toEqual([]);
	});
});

describe("readLanguages", () => {
	it("keeps the numbers and refuses what is not an object", () => {
		expect(readLanguages({ JavaScript: 120, CSS: 30, bad: "x" })).toEqual({
			JavaScript: 120,
			CSS: 30,
		});
		expect(readLanguages({})).toEqual({});
		expect(readLanguages([1])).toBeUndefined();
		expect(readLanguages(null)).toBeUndefined();
	});

	it("reads a recorded answer", async () => {
		const languages = readLanguages(
			await recordedJson(
				"ramazancetinkaya__snake-game",
				(owner, repo) => `${repoUrl(owner, repo)}/languages`,
			),
		);
		expect(Object.keys(languages ?? {}).sort()).toEqual([
			"CSS",
			"HTML",
			"JavaScript",
		]);
	});
});

describe("linkPages", () => {
	const api = "https://api.github.com/repositories/1/commits";

	it.each([
		[undefined, {}],
		["", {}],
		["garbage", {}],
		[
			`<${api}?per_page=100&page=2>; rel="next", <${api}?per_page=100&page=7>; rel="last"`,
			{ next: 2, last: 7 },
		],
		[`<${api}?per_page=100&page=2>; rel="next"`, { next: 2 }],
		[`<${api}?page=3&per_page=100>; rel="last"`, { last: 3 }],
		[
			`<${api}?per_page=100&page=1>; rel="prev", <${api}?per_page=100&page=1>; rel="first"`,
			{},
		],
		[
			`<${api}?per_page=100&page=12>; rel="last", <${api}?per_page=100&page=2>; rel="next"`,
			{ next: 2, last: 12 },
		],
		[`<${api}?per_page=100>; rel="next"`, {}],
		[`<${api}?page=abc>; rel="last"`, {}],
	])("reads %j", (header, pages) => {
		expect(linkPages(header)).toEqual(pages);
	});
});
