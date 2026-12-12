// Synthetic: the batch positions and dates are made by hand.
import { describe, expect, it } from "vitest";
import type { BatchFacts } from "../model/batch.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import { duplicateChecks } from "./duplicates.ts";
import { contextOf, fullSubmission } from "./test-facts.ts";

function run(
	id: string,
	options: { batch?: BatchFacts; previousSubmissionDate?: string } = {},
): Outcome {
	const more: Partial<Facts> = {
		submission: {
			...fullSubmission,
			...(options.previousSubmissionDate
				? { previousSubmissionDate: options.previousSubmissionDate }
				: {}),
		},
		...(options.batch ? { batch: options.batch } : {}),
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
			kind: "needsPerson",
			summary:
				"3 rows use this repository (rows 2, 3 (this one) and 5): each needs a duplicate justification.",
		});
	});

	it("flags a pair", () => {
		expect(run("DUP-SHARED-URL", { batch: pair })).toMatchObject({
			kind: "needsPerson",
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

	it("asks, and says the commits since are not shown yet", () => {
		const outcome = run("DUP-UPDATE-NEW-WORK", {
			previousSubmissionDate: "2026-09-01",
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("(2026-09-01)"),
		});
		expect(
			evidenceValue(outcome, "Commits and files since the earlier date"),
		).toBe("not shown yet");
	});
});
