import { describe, expect, it } from "vitest";
import type { ProgramResult } from "../model/report.ts";
import { summariseRow } from "./batch-summary.ts";
import { everyResult, isProgramResult, levelOf, titleOf } from "./rule-info.ts";
import { reportOf, result } from "./test-report.ts";

// Hand-made (synthetic) results.

const packResult = (
	ruleId: string,
	status: "fail" | "pass",
): ProgramResult => ({
	...result(ruleId, status),
	title: `Title of ${ruleId}`,
	level: "recommended",
	says: "Words of the page.",
});

describe("the title and level of a result's rule", () => {
	it("come from the catalogue for a universal rule", () => {
		const readme = result("README-PRESENT", "pass");
		expect(isProgramResult(readme)).toBe(false);
		expect(titleOf(readme)).toBe("The repository has a README");
		expect(levelOf(readme)).toBe("required");
	});

	it("come from the result itself for a rule of a program's pack", () => {
		const pack = packResult("PROG-X-1", "fail");
		expect(isProgramResult(pack)).toBe(true);
		expect(titleOf(pack)).toBe("Title of PROG-X-1");
		expect(levelOf(pack)).toBe("recommended");
	});

	it("are the id and nothing for a rule nobody knows", () => {
		const unknown = result("NOT-A-RULE", "pass");
		expect(titleOf(unknown)).toBe("NOT-A-RULE");
		expect(levelOf(unknown)).toBeUndefined();
	});
});

describe("every result of a report", () => {
	const program = {
		id: "x",
		name: "X",
		page: "https://x.example.test/",
		readOn: "2026-12-13",
		results: [packResult("PROG-X-1", "fail"), packResult("PROG-X-2", "pass")],
		counts: { pass: 1, fail: 1, warn: 0, review: 0, na: 0 },
	};

	it("is the universal results, then the program's", () => {
		const report = reportOf(
			"needs-changes",
			[result("README-PRESENT", "pass")],
			{
				program,
			},
		);
		expect(everyResult(report).map((r) => r.ruleId)).toEqual([
			"README-PRESENT",
			"PROG-X-1",
			"PROG-X-2",
		]);
	});

	it("is only the universal results when there is no program", () => {
		const report = reportOf("ready", [result("README-PRESENT", "pass")]);
		expect(everyResult(report)).toHaveLength(1);
	});

	it("is what a row of a batch counts, so a failure of the program is a failure of the row", () => {
		const report = reportOf(
			"needs-changes",
			[result("README-PRESENT", "pass")],
			{
				program,
			},
		);
		expect(summariseRow(1, report).counts).toMatchObject({
			failed: 1,
			passed: 2,
		});
	});
});
