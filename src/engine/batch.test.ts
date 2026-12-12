// Two kinds of test. The pure ones (which rows share a repository) and the rate-limit ones are
// synthetic: the repositories and their answers are written here. The end-to-end one runs recorded
// repositories (fixtures/Durburz__interphase and pod4g__hiper) through the batch.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import { fixtureFolder, loadFixtures } from "../fetch/fixture-disk.ts";
import {
	commitsUrl,
	languagesUrl,
	readmeUrl,
	repoUrl,
	treeUrl,
} from "../fetch/github-urls.ts";
import type { Submission } from "../model/submission.ts";
import { batchPositions, runBatch } from "./batch.ts";

const now = () => new Date("2026-12-12T12:00:00Z");
const options = { toolVersion: "0.0.0-test", now };
const submissionOf = (codeUrl: string): Submission => ({
	codeUrl,
	playableUrl: "",
});

describe("batchPositions", () => {
	it("numbers the rows from 1 and says how many there are", () => {
		expect(
			batchPositions([
				submissionOf("https://github.com/a/one"),
				submissionOf("https://github.com/a/two"),
			]),
		).toEqual([
			{ row: 1, rows: 2, sharedWith: [] },
			{ row: 2, rows: 2, sharedWith: [] },
		]);
	});

	it("finds the same repository written in different ways", () => {
		const positions = batchPositions([
			submissionOf("https://github.com/Owner/Repo"),
			submissionOf("github.com/owner/repo.git"),
			submissionOf("https://www.github.com/OWNER/REPO/"),
			submissionOf("https://github.com/owner/repo/tree/main/src"),
			submissionOf("http://github.com/owner/repo?tab=readme"),
			submissionOf("https://github.com/owner/other"),
		]);
		expect(positions.map((position) => position.sharedWith)).toEqual([
			[2, 3, 4, 5],
			[1, 3, 4, 5],
			[1, 2, 4, 5],
			[1, 2, 3, 5],
			[1, 2, 3, 4],
			[],
		]);
	});

	it("does not take a pull request for the repository itself", () => {
		const positions = batchPositions([
			submissionOf("https://github.com/o/r"),
			submissionOf("https://github.com/o/r/pull/3"),
			submissionOf("https://github.com/o/r/pull/3"),
		]);
		expect(positions.map((position) => position.sharedWith)).toEqual([
			[],
			[3],
			[2],
		]);
	});

	it("shares nothing for a row with no Code URL, and still pairs two identical odd links", () => {
		const positions = batchPositions([
			submissionOf(""),
			submissionOf("  "),
			submissionOf("my cool project"),
			submissionOf("My Cool Project"),
		]);
		expect(positions.map((position) => position.sharedWith)).toEqual([
			[],
			[],
			[4],
			[3],
		]);
	});
});

// A tiny repository: the answers GitHub gives for it, all with the same rate-limit headers.
function repositoryAnswers(
	name: string,
	remaining: number,
	resetAt = "2026-12-12T13:00:00Z",
): Recorded[] {
	const headers = {
		"x-ratelimit-limit": "60",
		"x-ratelimit-remaining": String(remaining),
		"x-ratelimit-reset": String(Date.parse(resetAt) / 1000),
	};
	const answer = (url: string, body: unknown): Recorded => ({
		url,
		status: 200,
		headers,
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
	return [
		answer(repoUrl("o", name), {
			full_name: `o/${name}`,
			name,
			owner: { login: "o" },
			default_branch: "main",
			html_url: `https://github.com/o/${name}`,
		}),
		answer(treeUrl("o", name, "main"), { tree: [], truncated: false }),
		answer(readmeUrl("o", name), `# ${name}`),
		answer(languagesUrl("o", name), {}),
		answer(commitsUrl("o", name), []),
	];
}

describe("runBatch, the rate limit", () => {
	it("stops cleanly before a row the limit cannot cover, and says when it resets", async () => {
		const transport = FixtureTransport.fromRecordings(
			repositoryAnswers("a", 3),
		);
		const result = await runBatch(
			[
				submissionOf("https://github.com/o/a"),
				submissionOf("https://github.com/o/b"),
			],
			transport,
			options,
		);
		expect(result.entries.map((entry) => entry.row)).toEqual([1]);
		expect(result.stopped).toEqual({
			row: 2,
			why: { reason: "rate-limited", resetAt: "2026-12-12T13:00:00.000Z" },
		});
		// Row 2 was not asked at all.
		expect(transport.requested.some((url) => url.includes("/o/b"))).toBe(false);
	});

	it("does not keep a row that ran into the limit, because some of its facts are missing", async () => {
		const reset = Date.parse("2026-12-12T13:00:00Z") / 1000;
		const transport = FixtureTransport.fromRecordings([
			...repositoryAnswers("a", 40).slice(0, 1),
			{
				url: treeUrl("o", "a", "main"),
				status: 403,
				headers: {
					"x-ratelimit-limit": "60",
					"x-ratelimit-remaining": "0",
					"x-ratelimit-reset": String(reset),
				},
				body: JSON.stringify({ message: "rate limit" }),
			},
		]);
		const result = await runBatch(
			[
				submissionOf("https://github.com/o/a"),
				submissionOf("https://github.com/o/b"),
			],
			transport,
			{ ...options, concurrency: 1 },
		);
		expect(result.entries).toEqual([]);
		expect(result.stopped).toMatchObject({
			row: 1,
			why: { reason: "rate-limited", resetAt: "2026-12-12T13:00:00.000Z" },
		});
	});

	it("goes on from the rows it kept once the limit has reset, and reads only the rest", async () => {
		const submissions = [
			submissionOf("https://github.com/o/a"),
			submissionOf("https://github.com/o/b"),
		];
		const first = await runBatch(
			submissions,
			FixtureTransport.fromRecordings(repositoryAnswers("a", 3)),
			options,
		);
		expect(first.stopped?.row).toBe(2);
		const later = FixtureTransport.fromRecordings(repositoryAnswers("b", 40));
		const second = await runBatch(submissions, later, {
			toolVersion: "0.0.0-test",
			now: () => new Date("2026-12-12T14:00:00Z"),
			resume: first.entries,
		});
		expect(second.stopped).toBeUndefined();
		expect(second.entries.map((entry) => entry.row)).toEqual([1, 2]);
		expect(second.entries[0]).toBe(first.entries[0]);
		expect(later.requested.every((url) => url.includes("/o/b"))).toBe(true);
	});

	it("keeps the rows in order when it resumes from rows that are not a prefix", async () => {
		const submissions = [
			submissionOf("https://github.com/o/a"),
			submissionOf("https://github.com/o/b"),
			submissionOf("https://github.com/o/c"),
		];
		const all = await runBatch(
			submissions,
			FixtureTransport.fromRecordings([
				...repositoryAnswers("a", 50),
				...repositoryAnswers("b", 50),
				...repositoryAnswers("c", 50),
			]),
			options,
		);
		expect(all.entries.map((entry) => entry.row)).toEqual([1, 2, 3]);
		const [one, , three] = all.entries;
		if (!one || !three) throw new Error("rows 1 and 3 were not done");
		const rest = await runBatch(
			submissions,
			FixtureTransport.fromRecordings(repositoryAnswers("b", 50)),
			{ ...options, resume: [three, one] },
		);
		expect(rest.entries.map((entry) => entry.row)).toEqual([1, 2, 3]);
	});

	it("reads the first row anyway when told to ignore the limit it knew of, and still stops at a real one", async () => {
		const submissions = [
			submissionOf("https://github.com/o/a"),
			submissionOf("https://github.com/o/b"),
		];
		const first = await runBatch(
			submissions,
			FixtureTransport.fromRecordings(repositoryAnswers("a", 3)),
			options,
		);
		expect(first.stopped?.row).toBe(2);
		// Same moment, so the old limit still looks in force; the limit was raised in between.
		const raised = FixtureTransport.fromRecordings(
			repositoryAnswers("b", 4900),
		);
		const second = await runBatch(submissions, raised, {
			...options,
			resume: first.entries,
			ignoreKnownLimit: true,
		});
		expect(second.stopped).toBeUndefined();
		expect(second.entries.map((entry) => entry.row)).toEqual([1, 2]);
	});

	it("stops again at once with the old limit when it is not told to ignore it", async () => {
		const submissions = [
			submissionOf("https://github.com/o/a"),
			submissionOf("https://github.com/o/b"),
		];
		const first = await runBatch(
			submissions,
			FixtureTransport.fromRecordings(repositoryAnswers("a", 3)),
			options,
		);
		const again = await runBatch(
			submissions,
			FixtureTransport.fromRecordings(repositoryAnswers("b", 4900)),
			{ ...options, resume: first.entries },
		);
		expect(again.stopped?.row).toBe(2);
	});

	it("pauses before a row when asked, keeps the rows done and goes on from there", async () => {
		const submissions = [
			submissionOf("https://github.com/o/a"),
			submissionOf("https://github.com/o/b"),
			submissionOf("https://github.com/o/c"),
		];
		const transport = FixtureTransport.fromRecordings([
			...repositoryAnswers("a", 50),
			...repositoryAnswers("b", 50),
			...repositoryAnswers("c", 50),
		]);
		let pause = false;
		const first = await runBatch(submissions, transport, {
			...options,
			onRow: () => {
				pause = true;
			},
			shouldPause: () => pause,
		});
		expect(first.paused).toEqual({ row: 2 });
		expect(first.stopped).toBeUndefined();
		expect(first.entries.map((entry) => entry.row)).toEqual([1]);
		expect(transport.requested.some((url) => url.includes("/o/b"))).toBe(false);

		const second = await runBatch(submissions, transport, {
			...options,
			resume: first.entries,
		});
		expect(second.paused).toBeUndefined();
		expect(second.entries.map((entry) => entry.row)).toEqual([1, 2, 3]);
	});

	it("does not pause after the last row, since there is nothing to pause before", async () => {
		const result = await runBatch(
			[submissionOf("https://github.com/o/a")],
			FixtureTransport.fromRecordings(repositoryAnswers("a", 50)),
			{ ...options, shouldPause: () => false },
		);
		expect(result.paused).toBeUndefined();
		expect(result.entries).toHaveLength(1);
	});

	it("calls back after each row", async () => {
		const seen: number[] = [];
		await runBatch(
			[submissionOf("https://github.com/o/a")],
			FixtureTransport.fromRecordings(repositoryAnswers("a", 50)),
			{ ...options, onRow: (entry, rows) => seen.push(entry.row * 10 + rows) },
		);
		expect(seen).toEqual([11]);
	});
});

describe("runBatch on recorded repositories", () => {
	it("finds a repository two rows share, in the results of both and of no other", async () => {
		const transport = await loadFixtures([
			fixtureFolder("Durburz__interphase"),
			fixtureFolder("pod4g__hiper"),
		]);
		const result = await runBatch(
			[
				submissionOf("https://github.com/Durburz/interphase"),
				submissionOf("https://github.com/pod4g/hiper"),
				submissionOf("https://www.github.com/Durburz/interphase.git"),
			],
			transport,
			options,
		);
		expect(result.stopped).toBeUndefined();
		const statusOf = (row: number, id: string) =>
			result.entries
				.find((entry) => entry.row === row)
				?.report.results.find((found) => found.ruleId === id)?.status;
		expect([1, 2, 3].map((row) => statusOf(row, "DUP-SHARED-URL"))).toEqual([
			"warn",
			"pass",
			"warn",
		]);
		expect([1, 2, 3].map((row) => statusOf(row, "DUP-JUSTIFIED"))).toEqual([
			"review",
			"na",
			"review",
		]);
		expect(result.entries[0]?.facts.batch).toEqual({
			row: 1,
			rows: 3,
			sharedWith: [3],
		});
		const summary = result.entries[0]?.report.results.find(
			(found) => found.ruleId === "DUP-SHARED-URL",
		)?.summary;
		expect(summary).toBe(
			"2 rows use this repository (rows 1 (this one) and 3): each needs a duplicate justification.",
		);
	});

	it("leaves out the rows it is told were done elsewhere, and still counts them for a shared repository", async () => {
		const transport = await loadFixtures([
			fixtureFolder("Durburz__interphase"),
			fixtureFolder("pod4g__hiper"),
		]);
		const result = await runBatch(
			[
				submissionOf("https://github.com/Durburz/interphase"),
				submissionOf("https://github.com/pod4g/hiper"),
				submissionOf("https://github.com/Durburz/interphase"),
			],
			transport,
			{ ...options, skip: [1] },
		);
		expect(result.entries.map((entry) => entry.row)).toEqual([2, 3]);
		expect(result.entries[1]?.facts.batch).toEqual({
			row: 3,
			rows: 3,
			sharedWith: [1],
		});
		expect(result.stopped).toBeUndefined();
	});

	it("a repository two rows share does not keep a row open once the person answers the two duplicate questions", async () => {
		const transport = await loadFixtures([
			fixtureFolder("Durburz__interphase"),
		]);
		const result = await runBatch(
			[
				submissionOf("https://github.com/Durburz/interphase"),
				submissionOf("https://github.com/Durburz/interphase"),
			],
			transport,
			{
				...options,
				answers: { "DUP-PREVIOUS": "yes", "DUP-JUSTIFIED": "yes" },
			},
		);
		expect(result.entries).toHaveLength(2);
		for (const entry of result.entries) {
			const duplicates = entry.report.results.filter((found) =>
				found.ruleId.startsWith("DUP-"),
			);
			expect(duplicates.filter((found) => found.status === "review")).toEqual(
				[],
			);
		}
	});
});
