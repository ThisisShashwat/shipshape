// Synthetic: hand-made answers in the shapes of Forgejo's REST API, replayed by a fixture transport.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { forgejoClient } from "./forgejo.ts";
import {
	commitDiffUrl,
	commitsUrl,
	compareUrl,
	languagesUrl,
	rawFileUrl,
	releasesUrl,
	repoUrl,
	topTreeUrl,
	treeUrl,
} from "./forgejo-urls.ts";

const clock = new Date("2026-12-13T03:00:00.000Z");
const owner = "someone";
const repo = "tuner";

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
		codeberg: forgejoClient(transport, { now: () => clock }),
	};
}

const commit = (sha: string, date: string, message: string) => ({
	sha,
	commit: { author: { date }, committer: { date }, message },
});

const diff = (path: string, added: number, removed = 0) =>
	[
		`diff --git a/${path} b/${path}`,
		`--- a/${path}`,
		`+++ b/${path}`,
		"@@ -1 +1 @@",
		...Array.from({ length: removed }, () => "-x"),
		...Array.from({ length: added }, () => "+y"),
		"",
	].join("\n");

describe("getRepo", () => {
	const info = {
		full_name: `${owner}/${repo}`,
		default_branch: "main",
		html_url: `https://codeberg.org/${owner}/${repo}`,
		topics: ["music"],
	};

	it("reads the repository and keeps the rate limit Codeberg sends in the IETF form", async () => {
		const { codeberg } = setup(
			answer(repoUrl(owner, repo), 200, info, {
				ratelimit: '"baseline";r=1999;t=600',
				"ratelimit-policy": '"baseline";q=2000;w=600',
			}),
		);
		expect(await codeberg.getRepo(owner, repo)).toMatchObject({
			ok: true,
			value: { fullName: "someone/tuner", topics: ["music"] },
			source: {
				label: "Codeberg repository",
				url: "https://codeberg.org/someone/tuner",
			},
		});
		expect(codeberg.rateLimit()).toEqual({
			limit: 2000,
			remaining: 1999,
			resetAt: "2026-12-13T03:10:00.000Z",
			service: "Codeberg",
		});
	});

	it("says a repository that was renamed was asked for under another name", async () => {
		const { codeberg } = setup(
			answer(repoUrl(owner, repo), 200, {
				...info,
				full_name: "someone/newname",
			}),
		);
		expect(await codeberg.getRepo(owner, repo)).toMatchObject({
			ok: true,
			value: { name: "newname", movedFrom: "someone/tuner" },
		});
	});

	it("says why a repository cannot be read, naming Codeberg", async () => {
		const { codeberg } = setup(
			answer(repoUrl(owner, repo), 404, {
				message: "The target couldn't be found.",
			}),
		);
		expect(await codeberg.getRepo(owner, repo)).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("getTree", () => {
	const blob = (path: string) => ({ path, type: "blob" });

	it("reads the tree of a branch, a page while Codeberg says it is cut", async () => {
		const { codeberg, transport } = setup(
			answer(treeUrl(owner, repo, "main", 1), 200, {
				tree: [blob("a.py")],
				truncated: true,
			}),
			answer(treeUrl(owner, repo, "main", 2), 200, {
				tree: [blob("b.py")],
				truncated: false,
			}),
		);
		expect(await codeberg.getTree(owner, repo, "main")).toMatchObject({
			ok: true,
			value: {
				entries: [{ path: "a.py" }, { path: "b.py" }],
				truncated: false,
				empty: false,
			},
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("is an empty repository when the first page is not found", async () => {
		const { codeberg } = setup(
			answer(treeUrl(owner, repo, "main", 1), 404, {}),
		);
		expect(await codeberg.getTree(owner, repo, "main")).toMatchObject({
			ok: true,
			value: { entries: [], empty: true },
		});
	});

	it("says the list is cut when it goes on past the pages it will read", async () => {
		const pages = Array.from({ length: 30 }, (_, i) =>
			answer(treeUrl(owner, repo, "main", i + 1), 200, {
				tree: [blob(`f${i}`)],
				truncated: true,
			}),
		);
		const { codeberg } = setup(...pages);
		const fact = await codeberg.getTree(owner, repo, "main");
		expect(fact.ok && fact.value.truncated).toBe(true);
	});
});

describe("getReadme", () => {
	it("finds the README by name in the top folder, then reads the file", async () => {
		const { codeberg, transport } = setup(
			answer(topTreeUrl(owner, repo, "main"), 200, {
				tree: [
					{ path: "main.go", type: "blob" },
					{ path: "README.md", type: "blob" },
				],
				truncated: false,
			}),
			answer(rawFileUrl(owner, repo, "main", "README.md"), 200, "# Tuner\n"),
		);
		expect(await codeberg.getReadme(owner, repo, "main")).toMatchObject({
			ok: true,
			value: { text: "# Tuner\n", truncated: false },
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("looks the default branch up first when the caller does not know it", async () => {
		const { codeberg, transport } = setup(
			answer(repoUrl(owner, repo), 200, {
				full_name: `${owner}/${repo}`,
				default_branch: "trunk",
			}),
			answer(topTreeUrl(owner, repo, "trunk"), 200, {
				tree: [{ path: "readme.rst", type: "blob" }],
				truncated: false,
			}),
			answer(rawFileUrl(owner, repo, "trunk", "readme.rst"), 200, "Tuner\n"),
		);
		expect(await codeberg.getReadme(owner, repo)).toMatchObject({ ok: true });
		expect(transport.requested).toHaveLength(3);
	});

	it("is not found for a repository with no README at its top", async () => {
		const { codeberg } = setup(
			answer(topTreeUrl(owner, repo, "main"), 200, {
				tree: [{ path: "main.go", type: "blob" }],
				truncated: false,
			}),
		);
		expect(await codeberg.getReadme(owner, repo, "main")).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("getLanguages", () => {
	it("gives the bytes of each language", async () => {
		const { codeberg } = setup(
			answer(languagesUrl(owner, repo), 200, { Go: 9000, Shell: 100 }),
		);
		expect(await codeberg.getLanguages(owner, repo)).toMatchObject({
			ok: true,
			value: { Go: 9000, Shell: 100 },
		});
	});
});

describe("getCommitFacts", () => {
	const page = (from: number, count: number) =>
		Array.from({ length: count }, (_, i) =>
			commit(`sha${from + i}`, "2026-03-01T10:00:00Z", `step ${from + i}`),
		);

	it("takes the exact count from the header and reads the oldest commit from the last page, with its files", async () => {
		const { codeberg, transport } = setup(
			answer(commitsUrl(owner, repo, 1), 200, page(0, 100), {
				"x-total-count": "230",
			}),
			answer(commitsUrl(owner, repo, 3), 200, page(200, 30)),
			answer(
				commitDiffUrl(owner, repo, "sha229"),
				200,
				diff("a.py", 3) + diff("b.py", 1),
			),
		);
		const fact = await codeberg.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(230);
		expect(fact.ok && fact.value.recent).toHaveLength(100);
		expect(fact.ok && fact.value.oldest).toMatchObject({
			sha: "sha229",
			filesChanged: 2,
		});
		expect(transport.requested).toHaveLength(3);
	});

	it("works out the last page from the page size Codeberg really uses (50), not the 100 that was asked", async () => {
		const { codeberg, transport } = setup(
			answer(commitsUrl(owner, repo, 1), 200, page(0, 50), {
				"x-total-count": "64",
			}),
			answer(commitsUrl(owner, repo, 2), 200, page(50, 14)),
			answer(commitDiffUrl(owner, repo, "sha63"), 200, diff("a.py", 3)),
		);
		const fact = await codeberg.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(64);
		expect(fact.ok && fact.value.recent).toHaveLength(50);
		expect(fact.ok && fact.value.oldest?.sha).toBe("sha63");
		expect(transport.requested).toHaveLength(3);
	});

	it("needs no last page for a short history", async () => {
		const { codeberg, transport } = setup(
			answer(commitsUrl(owner, repo, 1), 200, page(0, 4), {
				"x-total-count": "4",
			}),
			answer(commitDiffUrl(owner, repo, "sha3"), 200, diff("a.py", 3)),
		);
		const fact = await codeberg.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(4);
		expect(transport.requested).toHaveLength(2);
	});

	it("says why the oldest commit's files could not be read, and still counts", async () => {
		const { codeberg } = setup(
			answer(commitsUrl(owner, repo, 1), 200, page(0, 3), {
				"x-total-count": "3",
			}),
			answer(commitDiffUrl(owner, repo, "sha2"), 500, {}),
		);
		const fact = await codeberg.getCommitFacts(owner, repo);
		expect(fact.ok && fact.value.count).toBe(3);
		expect(fact.ok && fact.value.oldest?.detailUnavailable).toBeDefined();
	});

	it("is no commits for a repository that has none", async () => {
		const { codeberg } = setup(answer(commitsUrl(owner, repo, 1), 404, {}));
		expect(await codeberg.getCommitFacts(owner, repo)).toMatchObject({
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

	it("counts the lines each file of the commit added and removed from its diff, in one request", async () => {
		const { codeberg, transport } = setup(
			answer(
				commitDiffUrl(owner, repo, "abc"),
				200,
				diff("src/level.py", 3, 1) + diff("README.md", 1, 1),
			),
		);
		expect(await codeberg.getCommitChange(owner, repo, listed)).toMatchObject({
			ok: true,
			value: {
				sha: "abc",
				subject: "Add levels",
				files: [
					{ path: "src/level.py", additions: 3, deletions: 1 },
					{ path: "README.md", additions: 1, deletions: 1 },
				],
			},
		});
		expect(transport.requested).toHaveLength(1);
	});

	it("says a diff too large to read is too large", async () => {
		const { codeberg } = setup({
			url: commitDiffUrl(owner, repo, "abc"),
			status: 200,
			headers: {},
			body: "x",
			truncated: true,
		});
		expect(await codeberg.getCommitChange(owner, repo, listed)).toMatchObject({
			ok: false,
			why: { reason: "too-large" },
		});
	});
});

describe("getChangesSince", () => {
	const cut = "2026-03-01T23:59:59Z";

	it("reads the history to the first commit on or before the date, then compares it with the branch", async () => {
		const { codeberg, transport } = setup(
			answer(commitsUrl(owner, repo, 1), 200, [
				commit("c2", "2026-03-05T10:00:00Z", "Second"),
				commit("c1", "2026-03-02T10:00:00Z", "First"),
				commit("base1", "2026-02-20T10:00:00Z", "Before"),
			]),
			answer(compareUrl(owner, repo, "base1", "main"), 200, {
				total_commits: 2,
				commits: [
					commit("c1", "2026-03-02T10:00:00Z", "First"),
					commit("c2", "2026-03-05T10:00:00Z", "Second"),
				],
				files: [{ filename: "src/enemy.py", status: "added" }],
			}),
		);
		expect(
			await codeberg.getChangesSince(owner, repo, "main", cut),
		).toMatchObject({
			ok: true,
			value: {
				cut,
				noEarlierCommit: false,
				commits: 2,
				subjects: ["First", "Second"],
				files: [{ path: "src/enemy.py" }],
				linesKnown: false,
			},
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("says there was nothing before the date when the whole history is newer", async () => {
		const { codeberg } = setup(
			answer(commitsUrl(owner, repo, 1), 200, [
				commit("c1", "2026-03-02T10:00:00Z", "First"),
			]),
		);
		expect(
			await codeberg.getChangesSince(owner, repo, "main", cut),
		).toMatchObject({
			ok: true,
			value: { noEarlierCommit: true, commits: 0 },
		});
	});

	it("goes on to the next page while every commit is newer than the date, with pages of 50 as Codeberg gives", async () => {
		const newer = Array.from({ length: 50 }, (_, i) =>
			commit(`n${i}`, "2026-03-05T10:00:00Z", "newer"),
		);
		const { codeberg, transport } = setup(
			answer(commitsUrl(owner, repo, 1), 200, newer, { "x-total-count": "51" }),
			answer(commitsUrl(owner, repo, 2), 200, [
				commit("base", "2026-02-01T10:00:00Z", "old"),
			]),
			answer(compareUrl(owner, repo, "base", "main"), 200, {
				total_commits: 100,
				commits: [],
				files: [],
			}),
		);
		const fact = await codeberg.getChangesSince(owner, repo, "main", cut);
		expect(fact).toMatchObject({ ok: true, value: { commits: 100 } });
		expect(transport.requested).toHaveLength(3);
	});

	it("says why the comparison cannot be made", async () => {
		const { codeberg } = setup(
			answer(commitsUrl(owner, repo, 1), 200, [
				commit("base1", "2026-02-20T10:00:00Z", "x"),
			]),
			answer(compareUrl(owner, repo, "base1", "main"), 404, {}),
		);
		expect(
			await codeberg.getChangesSince(owner, repo, "main", cut),
		).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("getReleases, getFileTexts and getFileBytes", () => {
	it("reads the releases and says when there are more than a page", async () => {
		const { codeberg } = setup(
			answer(
				releasesUrl(owner, repo),
				200,
				[
					{
						tag_name: "v1",
						assets: [{ name: "tuner-linux", size: 5, download_count: 1 }],
					},
				],
				{ "x-total-count": "129" },
			),
		);
		expect(await codeberg.getReleases(owner, repo)).toMatchObject({
			ok: true,
			value: {
				releases: [{ tag: "v1", assets: [{ name: "tuner-linux", size: 5 }] }],
				truncated: true,
			},
		});
	});

	it("reads each file by its own request, and says why one could not be read", async () => {
		const { codeberg, transport } = setup(
			answer(rawFileUrl(owner, repo, "main", "go.mod"), 200, "module x\n"),
			answer(rawFileUrl(owner, repo, "main", "gone.txt"), 404, {}),
		);
		expect(
			await codeberg.getFileTexts(owner, repo, "main", ["go.mod", "gone.txt"]),
		).toMatchObject({
			ok: true,
			value: {
				"go.mod": { ok: true, text: "module x\n" },
				"gone.txt": { ok: false, why: { reason: "not-found" } },
			},
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("reads a file as bytes", async () => {
		const url = rawFileUrl(owner, repo, "main", "BOM.xlsx");
		const { codeberg } = setup({
			url,
			status: 200,
			headers: {},
			bodyBase64: btoa("PK"),
		});
		const fact = await codeberg.getFileBytes(owner, repo, "main", "BOM.xlsx");
		expect(fact.ok && [...fact.value]).toEqual([80, 75]);
	});
});
