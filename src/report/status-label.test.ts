import { describe, expect, it } from "vitest";
import type { Result, Status } from "../model/outcome.ts";
import { byAttention, statusLabel, tally, tallyLine } from "./status-label.ts";

// Synthetic results: hand-made, not recorded.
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

describe("statusLabel", () => {
	it.each([
		[result("A-ONE", "pass"), "Pass"],
		[result("A-ONE", "fail"), "Fail"],
		[result("A-ONE", "warn"), "Warning"],
		[result("A-ONE", "na"), "Not applicable"],
		[result("A-ONE", "review", { kind: "question" }), "Needs a person"],
		[
			result("A-ONE", "review", {
				kind: "unavailable",
				why: { reason: "timeout" },
			}),
			"Could not be read",
		],
		[result("A-ONE", "review"), "Needs a person"],
	])("%j is %s", (given, label) => {
		expect(statusLabel(given)).toBe(label);
	});
});

describe("byAttention", () => {
	it("puts failures first, then warnings, open results, passes and not applicable, keeping the order within a status", () => {
		const ordered = byAttention([
			result("PASS-ONE", "pass"),
			result("NA-ONE", "na"),
			result("REVIEW-ONE", "review", { kind: "question" }),
			result("WARN-ONE", "warn"),
			result("FAIL-ONE", "fail"),
			result("PASS-TWO", "pass"),
			result("FAIL-TWO", "fail"),
		]);
		expect(ordered.map((r) => r.ruleId)).toEqual([
			"FAIL-ONE",
			"FAIL-TWO",
			"WARN-ONE",
			"REVIEW-ONE",
			"PASS-ONE",
			"PASS-TWO",
			"NA-ONE",
		]);
	});

	it("does not change the list it is given", () => {
		const given = [result("PASS-ONE", "pass"), result("FAIL-ONE", "fail")];
		byAttention(given);
		expect(given.map((r) => r.ruleId)).toEqual(["PASS-ONE", "FAIL-ONE"]);
	});
});

describe("tally and tallyLine", () => {
	const results = [
		result("A-ONE", "fail"),
		result("B-TWO", "warn"),
		result("C-THREE", "warn"),
		result("D-FOUR", "review", { kind: "question" }),
		result("E-FIVE", "review"),
		result("F-SIX", "review", {
			kind: "unavailable",
			why: { reason: "browser-cors" },
		}),
		result("G-SEVEN", "pass"),
		result("H-EIGHT", "na"),
		result("I-NINE", "na"),
	];

	it("counts each kind, telling an open question from an unreadable page", () => {
		expect(tally(results)).toEqual({
			failed: 1,
			warnings: 2,
			waiting: 2,
			unreadable: 1,
			passed: 1,
			notApplicable: 2,
		});
	});

	it("counts add up to the results", () => {
		expect(Object.values(tally(results)).reduce((a, b) => a + b, 0)).toBe(
			results.length,
		);
	});

	it("says it in one sentence", () => {
		expect(tallyLine(tally(results))).toBe(
			"1 failed, 2 warnings, 2 waiting for a person, 1 could not be read, 1 passed, 2 not applicable",
		);
	});

	it("says a single warning in the singular", () => {
		expect(tallyLine(tally([result("A-ONE", "warn")]))).toContain("1 warning,");
	});
});
