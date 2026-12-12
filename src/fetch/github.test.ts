// "Recorded" tests run the client on the committed fixtures; "synthetic" tests use hand-made
// responses for the statuses and shapes that real repositories rarely give.
import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { fixtureFolder, loadFixture } from "./fixture-disk.ts";
import { githubClient } from "./github.ts";
import {
	commitsUrl,
	commitUrl,
	languagesUrl,
	pullFilesUrl,
	pullUrl,
	rawUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "./github-urls.ts";

const clock = new Date("2026-12-12T12:00:00.000Z");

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
	return { transport, github: githubClient(transport, { now: () => clock }) };
}

function whyOf(fact: { ok: boolean; why?: Why }): Why | undefined {
	return fact.ok ? undefined : fact.why;
}

describe("githubClient on recorded fixtures", () => {
	it.each([
		["Durburz__interphase", "master", 24, 1, 13],
		["pod4g__hiper", "master", 42, 1, 23],
		["ramazancetinkaya__snake-game", "main", 33, 1, 7],
	])(
		"%s: a full read takes seven requests when the history is short",
		async (slug, branch, commits, _pages, entries) => {
			const [owner = "", repo = ""] = slug.split("__");
			const transport = await loadFixture(fixtureFolder(slug));
			const github = githubClient(transport, { now: () => clock });

			const repoFact = await github.getRepo(owner, repo);
			const tree = await github.getTree(owner, repo, branch);
			const readme = await github.getReadme(owner, repo);
			const languages = await github.getLanguages(owner, repo);
			const history = await github.getCommitFacts(owner, repo);
			const releases = await github.getReleases(owner, repo);

			expect(repoFact.ok && repoFact.value.defaultBranch).toBe(branch);
			expect(repoFact.ok && repoFact.source).toEqual({
				label: "GitHub repository",
				url: `https://github.com/${owner}/${repo}`,
				readAt: "2026-12-12T12:00:00.000Z",
			});
			expect(tree.ok && tree.value.entries).toHaveLength(entries);
			expect(readme.ok && readme.value.text.length).toBeGreaterThan(100);
			expect(readme.ok && readme.value.truncated).toBe(false);
			expect(languages.ok).toBe(true);
			expect(history.ok && history.value.count).toBe(commits);
			expect(history.ok && history.value.recent).toHaveLength(commits);
			expect(history.ok && history.value.oldest?.filesChanged).toBeGreaterThan(
				0,
			);
			expect(releases).toMatchObject({
				ok: true,
				value: { releases: [], truncated: false },
			});
			expect(transport.unrecorded).toEqual([]);
			expect(transport.requested).toHaveLength(7);
		},
	);

	it("reads the oldest commit of a short history as the last of the first page", async () => {
		const transport = await loadFixture(fixtureFolder("pod4g__hiper"));
		const history = await githubClient(transport).getCommitFacts(
			"pod4g",
			"hiper",
		);
		expect(history.ok && history.value.oldest?.sha).toBe(
			"0e169a854e40b0977829a816b7adadb611217ca4",
		);
	});

	it("keeps the rate limit of the responses that carried one", async () => {
		const transport = await loadFixture(fixtureFolder("pod4g__hiper"));
		const github = githubClient(transport);
		expect(github.rateLimit()).toBeUndefined();
		await github.getRepo("pod4g", "hiper");
		const state = github.rateLimit();
		expect(state?.limit).toBe(60);
		expect(state?.remaining).toBeLessThanOrEqual(60);
		expect(Date.parse(state?.resetAt ?? "")).not.toBeNaN();
	});
});

describe("githubClient status mapping (synthetic)", () => {
	const url = repoUrl("o", "r");
	const repo = { full_name: "o/r", default_branch: "main" };

	it.each([
		[404, {}, { reason: "not-found" }],
		[401, {}, { reason: "forbidden" }],
		[451, {}, { reason: "forbidden" }],
		[403, {}, { reason: "forbidden" }],
		[429, {}, { reason: "rate-limited" }],
		[
			403,
			{
				"x-ratelimit-remaining": "0",
				"x-ratelimit-limit": "60",
				"x-ratelimit-reset": "1796000000",
			},
			{ reason: "rate-limited", resetAt: "2026-11-30T00:53:20.000Z" },
		],
		[
			429,
			{ "retry-after": "120" },
			{ reason: "rate-limited", resetAt: "2026-12-12T12:02:00.000Z" },
		],
		[500, {}, { reason: "network", detail: "GitHub answered 500" }],
		[502, {}, { reason: "network", detail: "GitHub answered 502" }],
		[422, {}, { reason: "network", detail: "GitHub answered 422" }],
	])(
		"a %i answer to the repository request is %j",
		async (status, headers, why) => {
			const { github } = setup(answer(url, status, "{}", headers));
			expect(whyOf(await github.getRepo("o", "r"))).toEqual(why);
		},
	);

	it("says too-large when the body was cut at the size cap", async () => {
		const { github } = setup({
			...answer(url, 200, '{"full_name":"o/r"'),
			truncated: true,
		});
		expect(whyOf(await github.getRepo("o", "r"))).toEqual({
			reason: "too-large",
		});
	});

	it("says so when the answer is not JSON or not a repository", async () => {
		const notJson: Why = {
			reason: "network",
			detail: "GitHub sent an answer that is not JSON",
		};
		const odd: Why = {
			reason: "network",
			detail: "GitHub sent an answer of a kind shipshape does not read",
		};
		expect(
			whyOf(await setup(answer(url, 200, "<html>")).github.getRepo("o", "r")),
		).toEqual(notJson);
		expect(
			whyOf(await setup(answer(url, 200, [])).github.getRepo("o", "r")),
		).toEqual(odd);
	});

	it("passes on why a request could not be made", async () => {
		const failed: Recorded = {
			url,
			status: 0,
			headers: {},
			error: { reason: "timeout" },
		};
		expect(whyOf(await setup(failed).github.getRepo("o", "r"))).toEqual({
			reason: "timeout",
		});
	});

	it("follows a moved repository and says where it was asked for", async () => {
		const { github } = setup(
			answer(url, 200, { ...repo, full_name: "new/name" }),
		);
		const fact = await github.getRepo("o", "r");
		expect(fact.ok && fact.value.fullName).toBe("new/name");
		expect(fact.ok && fact.value.movedFrom).toBe("o/r");
	});

	it("does not call a change of letter case a move", async () => {
		const { github } = setup(answer(url, 200, { ...repo, full_name: "O/R" }));
		const fact = await github.getRepo("o", "r");
		expect(fact.ok && fact.value.movedFrom).toBeUndefined();
	});

	it("keeps the rate limit from error answers too, and ignores a header it cannot read", async () => {
		const limited = answer(url, 403, "{}", {
			"x-ratelimit-limit": "60",
			"x-ratelimit-remaining": "0",
			"x-ratelimit-reset": "1796000000",
		});
		const first = setup(limited);
		await first.github.getRepo("o", "r");
		expect(first.github.rateLimit()).toEqual({
			limit: 60,
			remaining: 0,
			resetAt: "2026-11-30T00:53:20.000Z",
		});

		const garbled = setup(
			answer(url, 200, repo, {
				"x-ratelimit-limit": "many",
				"x-ratelimit-remaining": "3",
			}),
		);
		await garbled.github.getRepo("o", "r");
		expect(garbled.github.rateLimit()).toBeUndefined();
	});

	describe("a count that arrives after a lower one, or after a later window", () => {
		const counted = (remaining: number, reset: number) => ({
			"x-ratelimit-limit": "60",
			"x-ratelimit-remaining": String(remaining),
			"x-ratelimit-reset": String(reset),
		});
		const window = 1796000000;
		const readmeAnswer = (headers: Record<string, string>) =>
			answer(readmeUrl("o", "r"), 200, "# T\n", headers);
		const askBoth = async (...recordings: Recorded[]) => {
			const { github } = setup(...recordings);
			await github.getRepo("o", "r");
			await github.getReadme("o", "r");
			return github.rateLimit();
		};

		it("does not raise the count within one window: responses arrive in any order", async () => {
			const state = await askBoth(
				answer(url, 200, repo, counted(49, window)),
				readmeAnswer(counted(50, window)),
			);
			expect(state).toMatchObject({ remaining: 49 });
		});

		it("takes a lower count that comes later", async () => {
			const state = await askBoth(
				answer(url, 200, repo, counted(50, window)),
				readmeAnswer(counted(49, window)),
			);
			expect(state).toMatchObject({ remaining: 49 });
		});

		it("takes a later window with its higher count", async () => {
			const state = await askBoth(
				answer(url, 200, repo, counted(2, window)),
				readmeAnswer(counted(59, window + 3600)),
			);
			expect(state).toEqual({
				limit: 60,
				remaining: 59,
				resetAt: new Date((window + 3600) * 1000).toISOString(),
			});
		});

		it("ignores a response of an earlier window that comes late", async () => {
			const state = await askBoth(
				answer(url, 200, repo, counted(59, window + 3600)),
				readmeAnswer(counted(2, window)),
			);
			expect(state).toMatchObject({ remaining: 59 });
		});
	});
});

describe("githubClient trees, README, languages and releases (synthetic)", () => {
	it("gives an empty repository an empty tree instead of an error", async () => {
		const { github } = setup(
			answer(treeUrl("o", "r", "main"), 409, {
				message: "Git Repository is empty.",
			}),
		);
		expect(await github.getTree("o", "r", "main")).toMatchObject({
			ok: true,
			value: { entries: [], truncated: false, empty: true },
		});
	});

	it("passes on a truncated tree and a missing branch", async () => {
		const url = treeUrl("o", "r", "main");
		const cut = await setup(
			answer(url, 200, {
				tree: [{ path: "a", type: "blob" }],
				truncated: true,
			}),
		).github.getTree("o", "r", "main");
		expect(cut.ok && cut.value.truncated).toBe(true);
		expect(
			whyOf(
				await setup(answer(url, 404, "{}")).github.getTree("o", "r", "main"),
			),
		).toEqual({ reason: "not-found" });
	});

	describe("a list of files too big for one answer", () => {
		const all = treeUrl("o", "r", "main");
		const top = treeUrl("o", "r", "main", true);
		const tooBig = {
			...answer(all, 200, '{"tree":[{"path":"a"'),
			truncated: true,
		};

		it("asks for the top folder alone, and the list counts as cut", async () => {
			const { github, transport } = setup(
				tooBig,
				answer(top, 200, {
					tree: [
						{ path: "README.md", type: "blob", size: 10 },
						{ path: "src", type: "tree" },
					],
					truncated: false,
				}),
			);
			const tree = await github.getTree("o", "r", "main");
			expect(tree).toMatchObject({
				ok: true,
				value: {
					entries: [
						{ path: "README.md", type: "blob", size: 10 },
						{ path: "src", type: "tree" },
					],
					truncated: true,
					empty: false,
				},
			});
			expect(transport.requested).toEqual([all, top]);
		});

		it("is still unreadable, for the first reason, when the top folder cannot be read either", async () => {
			const { github } = setup(tooBig, answer(top, 404, "{}"));
			expect(whyOf(await github.getTree("o", "r", "main"))).toEqual({
				reason: "too-large",
			});
		});

		it("does not ask again for any other reason a list cannot be read", async () => {
			const { github, transport } = setup(answer(all, 404, "{}"));
			expect(whyOf(await github.getTree("o", "r", "main"))).toEqual({
				reason: "not-found",
			});
			expect(transport.requested).toEqual([all]);
		});

		it("builds the two addresses", () => {
			expect(all).toBe(
				"https://api.github.com/repos/o/r/git/trees/main?recursive=1",
			);
			expect(top).toBe("https://api.github.com/repos/o/r/git/trees/main");
		});
	});

	it("reads the README as text, and says when it was cut or is missing", async () => {
		const url = readmeUrl("o", "r");
		const text = await setup(answer(url, 200, "# Hi\n")).github.getReadme(
			"o",
			"r",
		);
		expect(text.ok && text.value).toEqual({ text: "# Hi\n", truncated: false });
		const cut = await setup({
			...answer(url, 200, "# H"),
			truncated: true,
		}).github.getReadme("o", "r");
		expect(cut.ok && cut.value.truncated).toBe(true);
		expect(
			whyOf(await setup(answer(url, 404, "{}")).github.getReadme("o", "r")),
		).toEqual({ reason: "not-found" });
	});

	it("reads languages", async () => {
		const { github } = setup(answer(languagesUrl("o", "r"), 200, { Go: 10 }));
		expect(await github.getLanguages("o", "r")).toMatchObject({
			ok: true,
			value: { Go: 10 },
		});
	});

	it("reads releases, and says when there are more than one page", async () => {
		const url = releasesUrl("o", "r");
		const body = [{ tag_name: "v1", assets: [{ name: "a.zip", size: 1 }] }];
		const one = await setup(answer(url, 200, body)).github.getReleases(
			"o",
			"r",
		);
		expect(one).toMatchObject({
			ok: true,
			value: { truncated: false, releases: [{ tag: "v1" }] },
		});
		const link = `<https://api.github.com/repositories/1/releases?per_page=100&page=2>; rel="next"`;
		const many = await setup(
			answer(url, 200, body, { link }),
		).github.getReleases("o", "r");
		expect(many.ok && many.value.truncated).toBe(true);
		expect(
			whyOf(await setup(answer(url, 404, "{}")).github.getReleases("o", "r")),
		).toEqual({ reason: "not-found" });
	});
});

describe("githubClient commit history (synthetic)", () => {
	const commit = (sha: string, day: number) => ({
		sha,
		commit: {
			author: { date: `2026-01-${String(day).padStart(2, "0")}T00:00:00Z` },
			message: `Commit ${sha}\n\nbody`,
		},
	});
	const link = (last: number) =>
		`<https://api.github.com/repositories/1/commits?per_page=100&page=2>; rel="next", <https://api.github.com/repositories/1/commits?per_page=100&page=${last}>; rel="last"`;

	it("counts a short history from the first page and reads the oldest from its end", async () => {
		const { github, transport } = setup(
			answer(commitsUrl("o", "r"), 200, [
				commit("c", 3),
				commit("b", 2),
				commit("a", 1),
			]),
			answer(commitUrl("o", "r", "a"), 200, { sha: "a", files: [{}, {}] }),
		);
		const fact = await github.getCommitFacts("o", "r");
		expect(fact.ok && fact.value.count).toBe(3);
		expect(fact.ok && fact.value.recent.map((item) => item.sha)).toEqual([
			"c",
			"b",
			"a",
		]);
		expect(fact.ok && fact.value.oldest).toMatchObject({
			sha: "a",
			subject: "Commit a",
			filesChanged: 2,
		});
		expect(transport.requested).toHaveLength(2);
	});

	it("counts a long history from the last page number and reads the oldest from the last page", async () => {
		const lastPage = [commit("z2", 5), commit("z1", 4)];
		const { github, transport } = setup(
			answer(commitsUrl("o", "r"), 200, [commit("n", 9)], { link: link(7) }),
			answer(commitsUrl("o", "r", 7), 200, lastPage),
			answer(commitUrl("o", "r", "z1"), 200, { files: [{}] }),
		);
		const fact = await github.getCommitFacts("o", "r");
		expect(fact.ok && fact.value.count).toBe(6 * 100 + 2);
		expect(fact.ok && fact.value.oldest?.sha).toBe("z1");
		expect(fact.ok && fact.value.recent).toHaveLength(1);
		expect(transport.requested).toEqual([
			commitsUrl("o", "r"),
			commitsUrl("o", "r", 7),
			commitUrl("o", "r", "z1"),
		]);
	});

	it("gives an empty repository a count of zero, from a 409 or from an empty list", async () => {
		const empty = await setup(
			answer(commitsUrl("o", "r"), 409, {
				message: "Git Repository is empty.",
			}),
		).github.getCommitFacts("o", "r");
		expect(empty).toMatchObject({ ok: true, value: { count: 0, recent: [] } });
		expect(empty.ok && empty.value.oldest).toBeUndefined();
		const none = await setup(
			answer(commitsUrl("o", "r"), 200, []),
		).github.getCommitFacts("o", "r");
		expect(none).toMatchObject({ ok: true, value: { count: 0 } });
	});

	it("is unavailable when the first page, or the last page of a long history, cannot be read", async () => {
		const limited = answer(commitsUrl("o", "r"), 403, "{}", {
			"x-ratelimit-remaining": "0",
		});
		expect(whyOf(await setup(limited).github.getCommitFacts("o", "r"))).toEqual(
			{ reason: "rate-limited" },
		);
		const stopped = await setup(
			answer(commitsUrl("o", "r"), 200, [commit("n", 9)], { link: link(3) }),
			answer(commitsUrl("o", "r", 3), 403, "{}", {
				"x-ratelimit-remaining": "0",
			}),
		).github.getCommitFacts("o", "r");
		expect(whyOf(stopped)).toEqual({ reason: "rate-limited" });
	});

	it("keeps the count and says why when the oldest commit's detail cannot be read", async () => {
		const history = [commit("b", 2), commit("a", 1)];
		const failing = await setup(
			answer(commitsUrl("o", "r"), 200, history),
			answer(commitUrl("o", "r", "a"), 502, "{}"),
		).github.getCommitFacts("o", "r");
		expect(failing.ok && failing.value.count).toBe(2);
		expect(failing.ok && failing.value.oldest?.filesChanged).toBeUndefined();
		expect(failing.ok && failing.value.oldest?.detailUnavailable).toEqual({
			reason: "network",
			detail: "GitHub answered 502",
		});
		const bare = await setup(
			answer(commitsUrl("o", "r"), 200, history),
			answer(commitUrl("o", "r", "a"), 200, { sha: "a" }),
		).github.getCommitFacts("o", "r");
		expect(bare.ok && bare.value.oldest?.detailUnavailable).toBeDefined();
	});
});

describe("githubClient pull requests (synthetic)", () => {
	it("reads a pull request and the paths it changed, and says when the list is cut", async () => {
		const { github } = setup(
			answer(pullUrl("o", "r", 7), 200, {
				number: 7,
				state: "open",
				title: "T",
				changed_files: 150,
			}),
			answer(
				pullFilesUrl("o", "r", 7),
				200,
				[{ filename: "a" }, { filename: "b" }],
				{
					link: `<https://api.github.com/repositories/1/pulls/7/files?per_page=100&page=2>; rel="next"`,
				},
			),
		);
		expect(await github.getPull("o", "r", 7)).toMatchObject({
			ok: true,
			value: { number: 7, changedFiles: 150 },
		});
		const files = await github.getPullFiles("o", "r", 7);
		expect(files.ok && files.value).toEqual({
			paths: ["a", "b"],
			truncated: true,
		});
	});

	it("is unavailable for a pull request that does not exist", async () => {
		const { github } = setup(
			answer(pullUrl("o", "r", 9), 404, "{}"),
			answer(pullFilesUrl("o", "r", 9), 404, "{}"),
		);
		expect(whyOf(await github.getPull("o", "r", 9))).toEqual({
			reason: "not-found",
		});
		expect(whyOf(await github.getPullFiles("o", "r", 9))).toEqual({
			reason: "not-found",
		});
	});
});

describe("githubClient selected files (synthetic)", () => {
	it("reads each file from raw.githubusercontent.com, one request each, and says why one is missing", async () => {
		const { github, transport } = setup(
			answer(rawUrl("o", "r", "main", "package.json"), 200, '{"name":"x"}'),
			answer(rawUrl("o", "r", "main", "bom.csv"), 404, "404: Not Found"),
			{
				...answer(rawUrl("o", "r", "main", "docs/big.md"), 200, "partial"),
				truncated: true,
			},
			{
				url: rawUrl("o", "r", "main", "a b.txt"),
				status: 0,
				headers: {},
				error: { reason: "timeout" },
			},
		);
		const fact = await github.getFileTexts("o", "r", "main", [
			"package.json",
			"bom.csv",
			"docs/big.md",
			"a b.txt",
		]);
		expect(fact.ok && fact.value).toEqual({
			"package.json": { ok: true, text: '{"name":"x"}', truncated: false },
			"bom.csv": { ok: false, why: { reason: "not-found" } },
			"docs/big.md": { ok: true, text: "partial", truncated: true },
			"a b.txt": { ok: false, why: { reason: "timeout" } },
		});
		expect(transport.requested).toHaveLength(4);
		expect(
			transport.requested.every((address) =>
				address.startsWith("https://raw.githubusercontent.com/"),
			),
		).toBe(true);
	});

	it("is available with no files when none are asked for, and sends no request", async () => {
		const { github, transport } = setup();
		expect(await github.getFileTexts("o", "r", "main", [])).toMatchObject({
			ok: true,
			value: {},
		});
		expect(transport.requested).toEqual([]);
	});

	it("reads one file as bytes, with one request, and explains one that is missing, cut or late", async () => {
		const zip = btoa(String.fromCharCode(0x50, 0x4b, 0x03, 0x04, 0xff));
		const { github, transport } = setup(
			{
				...answer(rawUrl("o", "r", "main", "bom.xlsx"), 200, ""),
				bodyBase64: zip,
			},
			answer(rawUrl("o", "r", "main", "gone.xlsx"), 404, "404: Not Found"),
			{
				...answer(rawUrl("o", "r", "main", "big.xlsx"), 200, ""),
				bodyBase64: zip,
				truncated: true,
			},
			{
				url: rawUrl("o", "r", "main", "late.xlsx"),
				status: 0,
				headers: {},
				error: { reason: "timeout" },
			},
		);
		const found = await github.getFileBytes("o", "r", "main", "bom.xlsx");
		expect(found.ok && [...found.value]).toEqual([
			0x50, 0x4b, 0x03, 0x04, 0xff,
		]);
		expect(
			whyOf(await github.getFileBytes("o", "r", "main", "gone.xlsx")),
		).toEqual({ reason: "not-found" });
		expect(
			whyOf(await github.getFileBytes("o", "r", "main", "big.xlsx")),
		).toEqual({ reason: "too-large" });
		expect(
			whyOf(await github.getFileBytes("o", "r", "main", "late.xlsx")),
		).toEqual({ reason: "timeout" });
		expect(transport.requested).toHaveLength(4);
	});

	it("keeps the API rate limit apart from the raw host, whatever headers it sends", async () => {
		const limits = {
			"x-ratelimit-limit": "5",
			"x-ratelimit-remaining": "1",
			"x-ratelimit-reset": "1796000000",
		};
		const { github } = setup(
			answer(rawUrl("o", "r", "main", "a"), 200, "x", limits),
		);
		await github.getFileTexts("o", "r", "main", ["a"]);
		expect(github.rateLimit()).toBeUndefined();
	});
});
