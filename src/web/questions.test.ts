import { describe, expect, it } from "vitest";
import type { Status } from "../model/outcome.ts";
import type { ProgramReport, ProgramResult } from "../model/report.ts";
import { result } from "../report/test-report.ts";
import { nextOpen, shownOrder, step } from "./questions.ts";

// Hand-made results (synthetic): the rule ids are real, the findings are not.

describe("shownOrder", () => {
	it("lists the results as the page shows them: by area, what needs attention first, none for another kind of project", () => {
		const results = [
			result("README-PRESENT", "pass"),
			result("PLAY-WORKS", "review"),
			result("CODE-PUBLIC", "fail"),
			result("PLAY-PUBLIC", "review"),
			result("HW-BOM", "na"),
		];
		expect(shownOrder(results)).toEqual([
			"CODE-PUBLIC",
			"README-PRESENT",
			"PLAY-WORKS",
			"PLAY-PUBLIC",
		]);
	});

	it("puts the program's rules that apply after the universal ones, what needs attention first, and keeps one the person said does not apply", () => {
		const packResult = (
			ruleId: string,
			status: Status,
			more: Partial<ProgramResult> = {},
		): ProgramResult => ({
			...result(ruleId, status),
			title: ruleId,
			level: "required",
			says: "A page.",
			...more,
		});
		const program: ProgramReport = {
			id: "x",
			name: "X",
			page: "https://example.com/",
			readOn: "2026-12-14",
			results: [
				packResult("PROG-X-1", "pass"),
				packResult("PROG-X-2", "na"),
				packResult("PROG-X-3", "review"),
				packResult("PROG-X-4", "na", { answer: "na" }),
				packResult("PROG-X-5", "fail"),
			],
			counts: { pass: 1, fail: 1, warn: 0, review: 1, na: 2 },
		};
		expect(shownOrder([result("README-PRESENT", "pass")], program)).toEqual([
			"README-PRESENT",
			"PROG-X-5",
			"PROG-X-3",
			"PROG-X-1",
			"PROG-X-4",
		]);
	});
});

describe("step", () => {
	const order = ["a", "b", "c"];

	it("moves one at a time and stops at the ends", () => {
		expect(step(order, "a", 1)).toBe("b");
		expect(step(order, "c", 1)).toBe("c");
		expect(step(order, "b", -1)).toBe("a");
		expect(step(order, "a", -1)).toBe("a");
	});

	it("starts at the first going forward and at the last going back when nothing is current", () => {
		expect(step(order, undefined, 1)).toBe("a");
		expect(step(order, undefined, -1)).toBe("c");
		expect(step(order, "gone", 1)).toBe("a");
	});

	it("has nowhere to go with nothing shown", () => {
		expect(step([], undefined, 1)).toBeUndefined();
	});
});

describe("nextOpen", () => {
	const order = ["a", "b", "c", "d", "e"];
	const open = new Set(["b", "d"]);

	it("finds the next question waiting, skipping the others", () => {
		expect(nextOpen(order, open, "a", 1)).toBe("b");
		expect(nextOpen(order, open, "b", 1)).toBe("d");
		expect(nextOpen(order, open, "d", -1)).toBe("b");
	});

	it("goes round the end", () => {
		expect(nextOpen(order, open, "d", 1)).toBe("b");
		expect(nextOpen(order, open, "b", -1)).toBe("d");
	});

	it("starts at the first going forward and the last going back when nothing is current", () => {
		expect(nextOpen(order, open, undefined, 1)).toBe("b");
		expect(nextOpen(order, open, undefined, -1)).toBe("d");
	});

	it("moves on from a result that is not itself waiting", () => {
		expect(nextOpen(order, open, "c", 1)).toBe("d");
		expect(nextOpen(order, open, "c", -1)).toBe("b");
	});

	it("is undefined when nothing is waiting, or only the current one is", () => {
		expect(nextOpen(order, new Set(), "a", 1)).toBeUndefined();
		expect(nextOpen(order, new Set(["b"]), "b", 1)).toBeUndefined();
		expect(nextOpen([], open, undefined, 1)).toBeUndefined();
	});
});
