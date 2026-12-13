// Synthetic: the batch positions and dates are made by hand.
import { describe, expect, it } from "vitest";
import { parseCodeUrl } from "../analyse/url.ts";
import { ruleById } from "../catalogue/index.ts";
import type { BatchFacts } from "../model/batch.ts";
import type { Facts } from "../model/facts.ts";
import type { SinceFacts } from "../model/github.ts";
import type { Outcome } from "../model/outcome.ts";
import { duplicateChecks } from "./duplicates.ts";
import { contextOf, failed, fullSubmission, read } from "./test-facts.ts";

function run(
	id: string,
	options: {
		batch?: BatchFacts;
		previousSubmissionDate?: string;
		since?: Facts["since"];
		code?: Facts["code"];
	} = {},
): Outcome {
	const more: Partial<Facts> = {
		submission: {
			...fullSubmission,
			...(options.previousSubmissionDate
				? { previousSubmissionDate: options.previousSubmissionDate }
				: {}),
		},
		...(options.batch ? { batch: options.batch } : {}),
		...(options.since ? { since: options.since } : {}),
		...(options.code ? { code: options.code } : {}),
	};
	const check = duplicateChecks[id];
	if (!check) throw new Error(`no check for ${id}`);
	return check(contextOf(more));
}

const alone: BatchFacts = { row: 2, rows: 4, sharedWith: [] };
const shared: BatchFacts = { row: 3, rows: 5, sharedWith: [5, 2] };
const pair: BatchFacts = { row: 1, rows: 2, sharedWith: [2] };

const evidenceValue = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

describe("DUP-SHARED-URL", () => {
	it("cannot decide a single check, and says to use a batch", () => {
		expect(run("DUP-SHARED-URL")).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("as a batch"),
		});
	});

	it("is met when no other row uses the repository", () => {
		const outcome = run("DUP-SHARED-URL", { batch: alone });
		expect(outcome).toMatchObject({
			kind: "met",
			summary: "No other row of the batch uses this repository.",
		});
		expect(evidenceValue(outcome, "Shared Code URL in the batch")).toBe(
			"no other row of the 4 rows uses this repository",
		);
	});

	it("flags a repository that three rows use, naming the rows and this one", () => {
		const outcome = run("DUP-SHARED-URL", { batch: shared });
		expect(outcome).toMatchObject({
			kind: "borderline",
			summary:
				"3 rows use this repository (rows 2, 3 (this one) and 5): each needs a duplicate justification.",
		});
	});

	it("flags a pair", () => {
		expect(run("DUP-SHARED-URL", { batch: pair })).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining(
				"2 rows use this repository (rows 1 (this one) and 2)",
			),
		});
	});
});

describe("DUP-PREVIOUS", () => {
	it("always asks a person, and says nothing shows an earlier submission when that is so", () => {
		const outcome = run("DUP-PREVIOUS");
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("Nothing shows an earlier submission"),
		});
		expect(evidenceValue(outcome, "The earlier date if given")).toBe(
			"none given",
		);
		expect(evidenceValue(outcome, "Shared Code URL in the batch")).toContain(
			"a single check",
		);
	});

	it("names the signs it has: a shared repository and a date", () => {
		const outcome = run("DUP-PREVIOUS", {
			batch: pair,
			previousSubmissionDate: "2026-09-01",
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"rows 1 (this one) and 2 use this repository; an earlier submission on 2026-09-01",
			),
		});
		expect(evidenceValue(outcome, "The earlier date if given")).toBe(
			"2026-09-01",
		);
	});
});

describe("DUP-JUSTIFIED", () => {
	it("steps aside when nothing shows a duplicate", () => {
		expect(run("DUP-JUSTIFIED")).toMatchObject({ kind: "notApplicable" });
		expect(run("DUP-JUSTIFIED", { batch: alone }).kind).toBe("notApplicable");
	});

	it("asks when another row shares the repository", () => {
		expect(run("DUP-JUSTIFIED", { batch: shared })).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"rows 2, 3 (this one) and 5 use this repository",
			),
		});
	});

	it("asks when an earlier submission was given", () => {
		const outcome = run("DUP-JUSTIFIED", {
			previousSubmissionDate: "2026-09-01",
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceValue(outcome, "The shared Code URL")).toBe(
			fullSubmission.codeUrl,
		);
	});
});

describe("DUP-UPDATE-NEW-WORK", () => {
	it("steps aside with no earlier date", () => {
		expect(run("DUP-UPDATE-NEW-WORK", { batch: shared })).toMatchObject({
			kind: "notApplicable",
		});
	});

	const date = "2026-09-01";
	const since = (more: Partial<SinceFacts> = {}): SinceFacts => ({
		cut: "2026-09-01T23:59:59Z",
		noEarlierCommit: false,
		commits: 5,
		firstAt: "2026-09-04T10:00:00Z",
		lastAt: "2026-10-12T10:00:00Z",
		subjects: ["Add enemies", "Add a boss"],
		files: [
			{ path: "src/enemy.py", additions: 120, deletions: 4 },
			{ path: "src/boss.py", additions: 60, deletions: 0 },
			{ path: "README.md", additions: 5, deletions: 1 },
		],
		filesTruncated: false,
		...more,
	});
	const asked = (fact: Facts["since"]) =>
		run("DUP-UPDATE-NEW-WORK", { previousSubmissionDate: date, since: fact });
	const labels = ruleById.get("DUP-UPDATE-NEW-WORK")?.question?.evidence;

	it("asks, and shows the commits and the files since the earlier date", () => {
		const outcome = asked(read(since()));
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("(2026-09-01)"),
		});
		expect(outcome).toMatchObject({
			summary: expect.stringContaining(
				"Since then: 5 commits changed 3 files, 2 of them of the project.",
			),
		});
		expect(evidenceValue(outcome, "Commits since the earlier date")).toBe(
			"5 commits after 2026-09-01, from 2026-09-04 to 2026-10-12",
		);
		expect(evidenceValue(outcome, "Files changed since the earlier date")).toBe(
			"3 files (185 lines added, 5 removed): 2 files of the project (184 lines), and README or documentation",
		);
		expect(evidenceValue(outcome, "The changed files")).toBe(
			"src/enemy.py (+120 -4)\nsrc/boss.py (+60 -0)\nREADME.md (+5 -1)",
		);
		expect(
			"evidence" in outcome && outcome.evidence.map((e) => e.label),
		).toEqual(labels);
	});

	it("says plainly when only the README and documentation changed", () => {
		const outcome = asked(
			read(
				since({
					commits: 3,
					files: [
						{ path: "README.md", additions: 9, deletions: 2 },
						{ path: "docs/setup.md", additions: 4, deletions: 0 },
						{ path: "assets/shot.png", additions: 0, deletions: 0 },
					],
				}),
			),
		);
		expect(outcome).toMatchObject({
			summary: expect.stringContaining(
				"Since then: 3 commits changed 3 files, only README, documentation, pictures or lockfiles.",
			),
		});
		expect(evidenceValue(outcome, "Files changed since the earlier date")).toBe(
			"3 files (13 lines added, 2 removed): only README or documentation and pictures",
		);
	});

	it("says when nothing was made after the date", () => {
		const outcome = asked(read(since({ commits: 0, files: [], subjects: [] })));
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"Since then: no commit was made after 2026-09-01.",
			),
		});
		expect(evidenceValue(outcome, "Commits since the earlier date")).toBe(
			"none: no commit was made after 2026-09-01, so the project has not changed since",
		);
		expect(evidenceValue(outcome, "Files changed since the earlier date")).toBe(
			"none",
		);
	});

	it("says when the repository has nothing from before the date", () => {
		const outcome = asked(
			read(since({ noEarlierCommit: true, commits: 0, files: [] })),
		);
		expect(outcome).toMatchObject({
			summary: expect.stringContaining(
				"the repository has no commit on or before 2026-09-01, so every commit is newer.",
			),
		});
		expect(evidenceValue(outcome, "Files changed since the earlier date")).toBe(
			"not compared: there was no earlier commit to compare with",
		);
	});

	it("leaves out the line counts, and says nothing about them, when the host gives none", () => {
		const outcome = asked(
			read(
				since({
					linesKnown: false,
					files: [
						{ path: "src/enemy.py", additions: 0, deletions: 0 },
						{ path: "README.md", additions: 0, deletions: 0 },
					],
				}),
			),
		);
		expect(evidenceValue(outcome, "Files changed since the earlier date")).toBe(
			"2 files: 1 file of the project, and README or documentation",
		);
		expect(evidenceValue(outcome, "The changed files")).toBe(
			"src/enemy.py\nREADME.md",
		);
	});

	it("names the host that cut the list of files", () => {
		const outcome = run("DUP-UPDATE-NEW-WORK", {
			previousSubmissionDate: date,
			since: read(since({ filesTruncated: true })),
			code: parseCodeUrl("https://gitlab.com/o/r"),
		});
		expect(
			evidenceValue(outcome, "Files changed since the earlier date"),
		).toMatch(/\(GitLab lists the first 3 files\)$/);
	});

	it("says how many files GitHub listed when the list is cut", () => {
		const outcome = asked(read(since({ filesTruncated: true })));
		expect(
			evidenceValue(outcome, "Files changed since the earlier date"),
		).toMatch(/\(GitHub lists the first 3 files\)$/);
	});

	it("still asks when GitHub could not be read, and says why", () => {
		const outcome = asked(
			failed({ reason: "rate-limited", resetAt: "2026-12-12T13:00:00Z" }),
		);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"could not be read: GitHub's request limit is used up until 2026-12-12 13:00 UTC.",
			),
		});
		expect(evidenceValue(outcome, "Commits since the earlier date")).toMatch(
			/^not read: GitHub's request limit/,
		);
	});

	it("says the date was not read when nothing was gathered for it", () => {
		const outcome = asked(undefined);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"the date is not written year-month-day",
			),
		});
	});
});
