// Synthetic: hand-made answers in the shapes of GitLab's REST API, replayed by a fixture transport.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { gitlabClient } from "./gitlab.ts";
import {
	commitBeforeUrl,
	commitDiffUrl,
	commitsUrl,
	compareUrl,
	languagesUrl,
	projectUrl,
	rawFileUrl,
	releasesUrl,
	topTreeUrl,
	treeUrl,
} from "./gitlab-urls.ts";

const clock = new Date("2026-12-12T12:00:00.000Z");
const owner = "group/sub";
const repo = "tool";

function answer(
	url: string,
	status: number,
	body: unknown,
	headers: Record<string, string> = {},
): Recorded {
	return {
		url,
		status,
		headers,
		body: typeof body === "string" ? body : JSON.stringify(body),
	};
}

function setup(...recordings: Recorded[]) {
	const transport = FixtureTransport.fromRecordings(recordings);
	return {
		transport,
		gitlab: gitlabClient(transport, { now: () => clock }),
	};
}

const commit = (id: string, date: string, title: string) => ({
	id,
	title,
	authored_date: date,
	committed_date: date,
});

describe("getRepo", () => {
	const project = {
		path_with_namespace: `${owner}/${repo}`,
		visibility: "public",
		default_branch: "main",
		web_url: `https://gitlab.com/${owner}/${repo}`,
		license: { key: "mit" },
	};

	it("reads the project by its encoded path, and keeps the rate limit GitLab sends", async () => {
		const { gitlab, transport } = setup(
			answer(projectUrl(owner, repo), 200, project, {
				"ratelimit-limit": "500",
				"ratelimit-remaining": "497",
				"ratelimit-reset": "1797134400",
			}),
		);
		const fact = await gitlab.getRepo(owner, repo);
		expect(fact).toMatchObject({
			ok: true,
			value: { fullName: "group/sub/tool", owner, name: repo, license: "MIT" },
			source: {
				label: "GitLab repository",
				url: "https://gitlab.com/group/sub/tool",
			},
		});
		expect(transport.requested).toEqual([
			"https://gitlab.com/api/v4/projects/group%2Fsub%2Ftool?license=true",
		]);
		expect(gitlab.rateLimit()).toEqual({
			limit: 500,
			remaining: 497,
			resetAt: "2026-12-13T04:00:00.000Z",
			service: "GitLab",
		});
	});

	it("says a project that is renamed was asked for under another name", async () => {
		const { gitlab } = setup(
			answer(projectUrl(owner, repo), 200, {
				...project,
				path_with_namespace: "group/sub/newname",
			}),
		);
		expect(await gitlab.getRepo(owner, repo)).toMatchObject({
			ok: true,
			value: { name: "newname", movedFrom: "group/sub/tool" },
		});
	});

	it("says why a project cannot be read", async () => {
		const { gitlab } = setup(
			answer(projectUrl(owner, repo), 404, {
				message: "404 Project Not Found",
			}),
		);
		expect(await gitlab.getRepo(owner, repo)).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});

	it("names GitLab when the answer is not JSON", async () => {
		const { gitlab } = setup(answer(projectUrl(owner, repo), 200, "<html>"));
		expect(await gitlab.getRepo(owner, repo)).toMatchObject({
			ok: false,
			why: { detail: "GitLab sent an answer that is not JSON" },
		});
	});
});

describe("getTree", () => {
	const blob = (path: string) => ({ path, type: "blob" });

	it("reads every page of the tree while GitLab names a next one", async () => {
		const { gitlab, transport } = setup(
			answer(treeUrl(owner, repo, "main", 1), 200, [blob("a.py")], {
				"x-next-page": "2",
			}),
			answer(treeUrl(owner, repo, "main", 2), 200, [blob("b.py")], {
				"x-next-page": "",
			}),
		);
		const fact = await gitlab.getTree(owner, repo, "main");
		expect(fact).toMatchObject({
			ok: true,
			value: {
				entries: [{ path: "a.py" }, { path: "b.py" }],
				truncated: false,
				empty: false,
			},
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("says the list is cut when it goes on past the pages it will read", async () => {
		const pages = Array.from({ length: 30 }, (_, i) =>
			answer(treeUrl(owner, repo, "main", i + 1), 200, [blob(`f${i}.py`)], {
				"x-next-page": String(i + 2),
			}),
		);
		const { gitlab } = setup(...pages);
		const fact = await gitlab.getTree(owner, repo, "main");
		expect(fact.ok && fact.value.truncated).toBe(true);
		expect(fact.ok && fact.value.entries).toHaveLength(30);
	});

	it("is an empty repository when the first page is not found", async () => {
		const { gitlab } = setup(
			answer(treeUrl(owner, repo, "main", 1), 404, {
				message: "404 Tree Not Found",
			}),
		);
		expect(await gitlab.getTree(owner, repo, "main")).toMatchObject({
			ok: true,
			value: { entries: [], empty: true },
		});
	});

	it("says why a later page could not be read", async () => {
		const { gitlab } = setup(
			answer(treeUrl(owner, repo, "main", 1), 200, [blob("a.py")], {
				"x-next-page": "2",
			}),
			answer(treeUrl(owner, repo, "main", 2), 500, {}),
		);
		expect(await gitlab.getTree(owner, repo, "main")).toMatchObject({
			ok: false,
		});
	});
});

describe("getReadme", () => {
	const top = (...names: string[]) =>
		names.map((path) => ({ path, type: "blob" }));

	it("finds the README by name in the top folder, then reads the file: two requests with the branch", async () => {
		const { gitlab, transport } = setup(
			answer(topTreeUrl(owner, repo, "main"), 200, top("main.py", "README.md")),
			answer(rawFileUrl(owner, repo, "main", "README.md"), 200, "# Tool\n"),
		);
		const fact = await gitlab.getReadme(owner, repo, "main");
		expect(fact).toMatchObject({
			ok: true,
			value: { text: "# Tool\n", truncated: false },
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("looks the default branch up first when the caller does not know it", async () => {
		const { gitlab, transport } = setup(
			answer(projectUrl(owner, repo), 200, {
				path_with_namespace: `${owner}/${repo}`,
				default_branch: "trunk",
			}),
			answer(topTreeUrl(owner, repo, "trunk"), 200, top("readme.rst")),
			answer(
				rawFileUrl(owner, repo, "trunk", "readme.rst"),
				200,
				"Tool\n====\n",
			),
		);
		expect(await gitlab.getReadme(owner, repo)).toMatchObject({
			ok: true,
			value: { text: "Tool\n====\n" },
		});
		expect(transport.requested).toHaveLength(3);
	});

	it("is not found for a project with no README at its top", async () => {
		const { gitlab } = setup(
			answer(topTreeUrl(owner, repo, "main"), 200, top("main.py")),
		);
		expect(await gitlab.getReadme(owner, repo, "main")).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("getLanguages", () => {
	it("gives each language's share", async () => {
		const { gitlab } = setup(
			answer(languagesUrl(owner, repo), 200, { Rust: 90.5, Shell: 9.5 }),
		);
		expect(await gitlab.getLanguages(owner, repo)).toMatchObject({
			ok: true,
			value: { Rust: 90.5, Shell: 9.5 },
		});
	});
});

describe("getCommitFacts", () => {
	const page = (from: number, count: number) =>
		Array.from({ length: count }, (_, i) =>
			commit(`sha${from + i}`, "2026-03-01T10:00:00Z", `step ${from + i}`),
		);
	const diff = (...paths: string[]) =>
		paths.map((path) => ({ new_path: path, diff: "+x\n" }));

	it("counts the commits over the pages and reads the oldest one's files", async () => {
		const { gitlab, transport } = setup(
			answer(commitsUrl(owner, repo, 1), 200, page(0, 100), {
				"x-next-page": "2",
			}),
			answer(commitsUrl(owner, repo, 2), 200, page(100, 50), {
				"x-next-page": "",
			}),
			answer(
				commitDiffUrl(owner, repo, "sha149"),
				200,
				diff("a.py", "b.py", "c.py"),
			),
		);
		const fact = await gitlab.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(150);
		expect(fact.ok && fact.value.recent).toHaveLength(100);
		expect(fact.ok && fact.value.oldest).toMatchObject({
			sha: "sha149",
			filesChanged: 3,
		});
		expect(transport.requested).toHaveLength(3);
	});

	it("says why the oldest commit's files could not be read, and still counts", async () => {
		const { gitlab } = setup(
			answer(commitsUrl(owner, repo, 1), 200, page(0, 3)),
			answer(commitDiffUrl(owner, repo, "sha2"), 500, {}),
		);
		const fact = await gitlab.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(3);
		expect(fact.ok && fact.value.oldest?.detailUnavailable).toBeDefined();
		expect(fact.ok && fact.value.oldest?.filesChanged).toBeUndefined();
	});

	it("counts as far as it read, and gives no oldest commit, for a history longer than the pages it reads", async () => {
		const pages = Array.from({ length: 30 }, (_, i) =>
			answer(commitsUrl(owner, repo, i + 1), 200, page(i * 100, 100), {
				"x-next-page": String(i + 2),
			}),
		);
		const { gitlab } = setup(...pages);
		const fact = await gitlab.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(3000);
		expect(fact.ok && fact.value.oldest).toBeUndefined();
	});

	it("is no commits for a project that has none", async () => {
		const { gitlab } = setup(
			answer(commitsUrl(owner, repo, 1), 404, {
				message: "404 Commits Not Found",
			}),
		);
		expect(await gitlab.getCommitFacts(owner, repo)).toMatchObject({
			ok: true,
			value: { count: 0, recent: [] },
		});
	});
});

describe("getCommitChange", () => {
	const listed = {
		sha: "abc",
		authoredAt: "2026-03-01T10:00:00Z",
		committedAt: "2026-03-01T10:00:00Z",
		subject: "Add levels",
	};

	it("counts the lines each file of the commit added and removed, in one request", async () => {
		const { gitlab, transport } = setup(
			answer(commitDiffUrl(owner, repo, "abc"), 200, [
				{
					new_path: "src/level.py",
					diff: "@@ -1 +1,3 @@\n-old\n+new\n+newer\n+newest\n",
				},
				{ new_path: "README.md", diff: "@@ -1 +1 @@\n-a\n+b\n" },
			]),
		);
		expect(await gitlab.getCommitChange(owner, repo, listed)).toMatchObject({
			ok: true,
			value: {
				sha: "abc",
				authoredAt: "2026-03-01T10:00:00Z",
				subject: "Add levels",
				files: [
					{ path: "src/level.py", additions: 3, deletions: 1 },
					{ path: "README.md", additions: 1, deletions: 1 },
				],
			},
		});
		expect(transport.requested).toHaveLength(1);
	});

	it("says why a commit's files cannot be read", async () => {
		const { gitlab } = setup(
			answer(commitDiffUrl(owner, repo, "abc"), 404, {}),
		);
		expect(await gitlab.getCommitChange(owner, repo, listed)).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("getChangesSince", () => {
	const cut = "2026-03-01T23:59:59Z";
	const before = commitBeforeUrl(owner, repo, "main", cut);
	const compare = compareUrl(owner, repo, "base1", "main");

	it("finds the commit the date stands at on the branch, then compares it with the branch", async () => {
		const { gitlab, transport } = setup(
			answer(before, 200, [
				commit("base1", "2026-02-20T10:00:00Z", "Last before"),
			]),
			answer(compare, 200, {
				commits: [commit("c1", "2026-03-02T10:00:00Z", "Add enemies")],
				diffs: [{ new_path: "src/enemy.py", diff: "+a\n+b\n" }],
			}),
		);
		expect(
			await gitlab.getChangesSince(owner, repo, "main", cut),
		).toMatchObject({
			ok: true,
			value: {
				cut,
				noEarlierCommit: false,
				commits: 1,
				subjects: ["Add enemies"],
				files: [{ path: "src/enemy.py", additions: 2, deletions: 0 }],
			},
		});
		expect(transport.requested).toEqual([before, compare]);
	});

	it("says there was nothing before the date, with one request", async () => {
		const { gitlab, transport } = setup(answer(before, 200, []));
		expect(
			await gitlab.getChangesSince(owner, repo, "main", cut),
		).toMatchObject({
			ok: true,
			value: { noEarlierCommit: true, commits: 0 },
		});
		expect(transport.requested).toEqual([before]);
	});

	it("says why the comparison cannot be made", async () => {
		const { gitlab } = setup(
			answer(before, 200, [commit("base1", "2026-02-20T10:00:00Z", "x")]),
			answer(compare, 404, {}),
		);
		expect(
			await gitlab.getChangesSince(owner, repo, "main", cut),
		).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("getReleases", () => {
	it("reads the releases, and says when GitLab has more pages", async () => {
		const { gitlab } = setup(
			answer(
				releasesUrl(owner, repo),
				200,
				[{ tag_name: "v1", assets: { links: [{ name: "tool.exe" }] } }],
				{ "x-next-page": "2" },
			),
		);
		expect(await gitlab.getReleases(owner, repo)).toMatchObject({
			ok: true,
			value: {
				releases: [{ tag: "v1", assets: [{ name: "tool.exe" }] }],
				truncated: true,
			},
		});
	});
});

describe("getFileTexts and getFileBytes", () => {
	it("reads each file by its own request, and says why one could not be read", async () => {
		const { gitlab, transport } = setup(
			answer(rawFileUrl(owner, repo, "main", "package.json"), 200, "{}"),
			answer(rawFileUrl(owner, repo, "main", "gone.txt"), 404, {}),
		);
		const fact = await gitlab.getFileTexts(owner, repo, "main", [
			"package.json",
			"gone.txt",
		]);
		expect(fact).toMatchObject({
			ok: true,
			value: {
				"package.json": { ok: true, text: "{}" },
				"gone.txt": { ok: false, why: { reason: "not-found" } },
			},
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("reads a file as bytes", async () => {
		const url = rawFileUrl(owner, repo, "main", "BOM.xlsx");
		const { gitlab } = setup({
			url,
			status: 200,
			headers: {},
			bodyBase64: btoa("PK"),
		});
		const fact = await gitlab.getFileBytes(owner, repo, "main", "BOM.xlsx");
		expect(fact.ok && [...fact.value]).toEqual([80, 75]);
	});
});
