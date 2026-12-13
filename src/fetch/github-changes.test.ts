// Hand-made (synthetic) answers for the two reads of what changed: one commit's files, and the work
// since an earlier date.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { githubClient } from "./github.ts";
import { commitBeforeUrl, commitUrl, compareUrl } from "./github-urls.ts";

const clock = new Date("2026-12-12T12:00:00.000Z");

function answer(
	url: string,
	status: number,
	body: unknown,
	headers: Record<string, string> = {},
): Recorded {
	return { url, status, headers, body: JSON.stringify(body) };
}

function setup(...recordings: Recorded[]) {
	const transport = FixtureTransport.fromRecordings(recordings);
	return { transport, github: githubClient(transport, { now: () => clock }) };
}

const commit = (sha: string, date: string, message: string) => ({
	sha,
	commit: { author: { date }, committer: { date }, message },
});

/** The commit as the list of commits gave it: the client opens it by its hash. */
const listed = (sha: string) => ({
	sha,
	authoredAt: "2026-03-01T10:00:00Z",
	committedAt: "2026-03-01T10:00:00Z",
	subject: "A commit",
});

describe("getCommitChange", () => {
	const url = commitUrl("o", "r", "abc");

	it("reads the files of one commit, in one request", async () => {
		const { github, transport } = setup(
			answer(url, 200, {
				...commit("abc", "2026-03-01T10:00:00Z", "Add levels"),
				files: [{ filename: "src/level.py", additions: 40, deletions: 2 }],
			}),
		);
		const fact = await github.getCommitChange("o", "r", listed("abc"));
		expect(fact).toMatchObject({
			ok: true,
			value: {
				sha: "abc",
				subject: "Add levels",
				files: [{ path: "src/level.py", additions: 40, deletions: 2 }],
			},
			source: { url: "https://github.com/o/r/commit/abc" },
		});
		expect(transport.requested).toEqual([url]);
	});

	it("says why a commit cannot be read", async () => {
		const { github } = setup(answer(url, 404, { message: "Not Found" }));
		expect(await github.getCommitChange("o", "r", listed("abc"))).toMatchObject(
			{
				ok: false,
				why: { reason: "not-found" },
			},
		);
	});

	it("names the rate limit when GitHub has run out", async () => {
		const { github } = setup(
			answer(
				url,
				403,
				{ message: "API rate limit exceeded" },
				{ "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1797134400" },
			),
		);
		expect(await github.getCommitChange("o", "r", listed("abc"))).toMatchObject(
			{
				ok: false,
				why: { reason: "rate-limited" },
			},
		);
	});

	it("does not read an answer that has no file list", async () => {
		const { github } = setup(
			answer(url, 200, commit("abc", "2026-03-01T10:00:00Z", "m")),
		);
		expect(await github.getCommitChange("o", "r", listed("abc"))).toMatchObject(
			{
				ok: false,
				why: { reason: "network" },
			},
		);
	});
});

describe("getChangesSince", () => {
	const cut = "2026-03-01T23:59:59Z";
	const before = commitBeforeUrl("o", "r", cut);
	const compare = compareUrl("o", "r", "base1", "main");
	const earlier = answer(before, 200, [
		commit("base1", "2026-02-20T10:00:00Z", "Last before"),
	]);

	it("finds the commit the earlier date stands at, then compares it with the branch", async () => {
		const { github, transport } = setup(
			earlier,
			answer(compare, 200, {
				total_commits: 2,
				commits: [
					commit("c1", "2026-03-02T10:00:00Z", "Add enemies"),
					commit("c2", "2026-03-05T10:00:00Z", "Add a boss"),
				],
				files: [
					{ filename: "src/enemy.py", additions: 30, deletions: 0 },
					{ filename: "README.md", additions: 2, deletions: 1 },
				],
			}),
		);
		const fact = await github.getChangesSince("o", "r", "main", cut);
		expect(fact).toMatchObject({
			ok: true,
			value: {
				cut,
				noEarlierCommit: false,
				commits: 2,
				firstAt: "2026-03-02T10:00:00Z",
				lastAt: "2026-03-05T10:00:00Z",
				subjects: ["Add enemies", "Add a boss"],
				filesTruncated: false,
			},
		});
		expect(fact.ok && fact.value.files.map((file) => file.path)).toEqual([
			"src/enemy.py",
			"README.md",
		]);
		expect(transport.requested).toEqual([before, compare]);
	});

	it("says there was nothing before the date, with one request", async () => {
		const { github, transport } = setup(answer(before, 200, []));
		expect(await github.getChangesSince("o", "r", "main", cut)).toMatchObject({
			ok: true,
			value: { cut, noEarlierCommit: true, commits: 0, files: [] },
		});
		expect(transport.requested).toEqual([before]);
	});

	it("is no commits and no files when nothing was made after the date", async () => {
		const { github } = setup(
			earlier,
			answer(compare, 200, { total_commits: 0, commits: [], files: [] }),
		);
		expect(await github.getChangesSince("o", "r", "main", cut)).toMatchObject({
			ok: true,
			value: { noEarlierCommit: false, commits: 0, files: [] },
		});
	});

	it("marks the files as cut when the page of 100 files has a next page", async () => {
		const files = Array.from({ length: 100 }, (_, i) => ({
			filename: `f${i}.py`,
			additions: 1,
			deletions: 0,
		}));
		const { github } = setup(
			earlier,
			answer(
				compare,
				200,
				{ total_commits: 3, commits: [], files },
				{
					link: `<${compare}&page=2>; rel="next", <${compare}&page=2>; rel="last"`,
				},
			),
		);
		const fact = await github.getChangesSince("o", "r", "main", cut);
		expect(fact.ok && fact.value.filesTruncated).toBe(true);
		expect(fact.ok && fact.value.files).toHaveLength(100);
	});

	it("does not call the files cut when only the commits go on to a next page", async () => {
		const { github } = setup(
			earlier,
			answer(
				compare,
				200,
				{
					total_commits: 140,
					commits: [commit("c1", "2026-03-02T10:00:00Z", "m")],
					files: [{ filename: "a.py", additions: 1, deletions: 0 }],
				},
				{ link: `<${compare}&page=2>; rel="next"` },
			),
		);
		const fact = await github.getChangesSince("o", "r", "main", cut);
		expect(fact.ok && fact.value.filesTruncated).toBe(false);
		expect(fact.ok && fact.value.commits).toBe(140);
	});

	it("says why when the commit before the date cannot be found", async () => {
		const { github, transport } = setup(
			answer(before, 404, { message: "Not Found" }),
		);
		expect(await github.getChangesSince("o", "r", "main", cut)).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
		expect(transport.requested).toEqual([before]);
	});

	it("says why when the comparison cannot be made", async () => {
		const { github } = setup(
			earlier,
			answer(compare, 404, { message: "Not Found" }),
		);
		expect(await github.getChangesSince("o", "r", "main", cut)).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});

	it("does not read an answer that is not a comparison", async () => {
		const { github } = setup(earlier, answer(compare, 200, { message: "odd" }));
		expect(await github.getChangesSince("o", "r", "main", cut)).toMatchObject({
			ok: false,
			why: { reason: "network" },
		});
	});
});
