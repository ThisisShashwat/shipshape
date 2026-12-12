import { describe, expect, it } from "vitest";
import { factsOf, fullSubmission } from "../checks/test-facts.ts";
import type { Result, Status } from "../model/outcome.ts";
import { buildReport, notChecked } from "./report.ts";
import { countStatuses } from "./status.ts";

const now = () => new Date("2026-12-12T12:00:00Z");
const options = { toolVersion: "1.2.3", now };

// Synthetic facts and results: hand-made, not recorded.
function result(
	ruleId: string,
	status: Status,
	review?: Result["review"],
): Result {
	return {
		ruleId,
		status,
		summary: "s",
		evidence: [{ label: "l", value: "v" }],
		...(review ? { review } : {}),
	};
}

describe("countStatuses", () => {
	it("counts each status, with a zero for those that do not occur", () => {
		expect(
			countStatuses([
				result("A-ONE", "pass"),
				result("B-TWO", "pass"),
				result("C-THREE", "warn"),
			]),
		).toEqual({ pass: 2, fail: 0, warn: 1, review: 0, na: 0 });
		expect(countStatuses([])).toEqual({
			pass: 0,
			fail: 0,
			warn: 0,
			review: 0,
			na: 0,
		});
	});
});

describe("notChecked", () => {
	it("lists the results that could not be read, with the reason, and nothing else", () => {
		const why = {
			reason: "rate-limited",
			resetAt: "2026-12-12T13:00:00Z",
		} as const;
		expect(
			notChecked([
				result("A-ONE", "review", { kind: "unavailable", why }),
				result("B-TWO", "review", { kind: "question" }),
				result("C-THREE", "pass"),
			]),
		).toEqual([{ ruleId: "A-ONE", why }]);
	});
});

describe("buildReport", () => {
	it("describes the tool, the time, the submission and the types", () => {
		const report = buildReport(factsOf(), {}, options);
		expect(report).toMatchObject({
			schemaVersion: 1,
			tool: { name: "shipshape", version: "1.2.3" },
			generatedAt: "2026-12-12T12:00:00.000Z",
			submission: fullSubmission,
			types: {
				chosen: [],
				detected: [],
				overridden: false,
				confidence: "low",
			},
		});
	});

	it("counts add up to the results", () => {
		const report = buildReport(factsOf(), {}, options);
		const total = Object.values(report.counts).reduce((a, b) => a + b, 0);
		expect(total).toBe(report.results.length);
	});

	it("is undecided while the type is unknown, and while rules have no check, and says why", () => {
		const report = buildReport(factsOf(), {}, options);
		expect(report.verdict).toBe("undecided");
		expect(report.open).toContainEqual({ kind: "type-unknown" });
		expect(
			report.open.some((reason) => reason.kind === "not-implemented"),
		).toBe(report.notImplemented.length > 0);
	});

	it("lists what could not be read, with the reason, in notChecked", () => {
		const report = buildReport(factsOf(), {}, options);
		expect(report.notChecked).toContainEqual({
			ruleId: "CODE-PUBLIC",
			why: { reason: "timeout" },
		});
	});

	it("needs changes when a required field is missing, and says nothing is open", () => {
		const report = buildReport(
			factsOf({ submission: { ...fullSubmission, codeUrl: "" } }),
			{},
			options,
		);
		expect(report.verdict).toBe("needs-changes");
		expect(report.open).toEqual([]);
		const failed = report.results.filter((r) => r.status === "fail");
		expect(failed.map((r) => r.ruleId)).toContain("FIELD-CODE-URL");
		expect(report.counts.fail).toBe(failed.length);
		expect(failed.every((r) => (r.fix ?? "").length > 0)).toBe(true);
	});

	it("carries the rate limit GitHub reported, and leaves the field out when there is none", () => {
		const limit = {
			limit: 60,
			remaining: 12,
			resetAt: "2026-12-12T13:00:00.000Z",
		};
		expect(
			buildReport(factsOf({ rateLimit: limit }), {}, options).rateLimit,
		).toEqual(limit);
		expect("rateLimit" in buildReport(factsOf(), {}, options)).toBe(false);
	});

	it("ignores an answer to a rule that does not exist", () => {
		const facts = factsOf();
		const first = buildReport(facts, {}, options);
		const second = buildReport(facts, { "NOT-A-RULE": "yes" }, options);
		expect(second).toEqual(first);
	});
});
