import { describe, expect, it } from "vitest";
import type { Verdict } from "../model/outcome.ts";
import { reportOf, result } from "../report/test-report.ts";
import {
	filterRows,
	filters,
	nextWaitingRow,
	type QueueRowView,
	type RowSummary,
	sortRows,
	summarise,
	verdictOrder,
} from "./queue-view.ts";

// Hand-made rows and reports (synthetic).
const summary = (
	verdict: Verdict,
	waiting = 0,
	more: Partial<RowSummary> = {},
): RowSummary => ({
	verdict,
	failed: 0,
	warnings: 0,
	waiting,
	unreadable: 0,
	...more,
});

const row = (n: number, rowSummary?: RowSummary): QueueRowView => ({
	row: n,
	submission: { codeUrl: `https://github.com/o/r${n}`, playableUrl: "" },
	...(rowSummary ? { summary: rowSummary } : {}),
});

describe("summarise", () => {
	it("counts what the table shows from the report's results", () => {
		const report = reportOf("needs-changes", [
			result("README-PRESENT", "fail"),
			result("README-SETUP", "fail"),
			result("LIC-PRESENT", "warn"),
			result("PLAY-WORKS", "review"),
			result("PLAY-PUBLIC", "review"),
			result("PLAY-REACHABLE", "review", {
				review: { kind: "unavailable", why: { reason: "browser-cors" } },
			}),
			result("CODE-PUBLIC", "pass"),
		]);
		expect(summarise(report)).toEqual({
			verdict: "needs-changes",
			failed: 2,
			warnings: 1,
			waiting: 2,
			unreadable: 1,
		});
	});
});

describe("the filters", () => {
	it("offers all rows, the rows waiting, the rows not checked and each verdict", () => {
		expect(filters.map((filter) => filter.id)).toEqual([
			"all",
			"waiting",
			"unchecked",
			...verdictOrder,
		]);
		for (const filter of filters) expect(filter.label).not.toBe("");
	});
});

describe("filterRows", () => {
	const rows = [
		row(1, summary("ready")),
		row(2, summary("needs-changes", 3)),
		row(3),
		row(4, summary("undecided", 1)),
		row(5, summary("needs-changes")),
	];
	const numbers = (list: readonly QueueRowView[]) => list.map((r) => r.row);

	it.each([
		["all", [1, 2, 3, 4, 5]],
		["waiting", [2, 4]],
		["unchecked", [3]],
		["ready", [1]],
		["needs-changes", [2, 5]],
		["undecided", [4]],
		["not-eligible", []],
	] as const)("%s shows rows %j", (filter, expected) => {
		expect(numbers(filterRows(rows, filter))).toEqual(expected);
	});

	it("does not change the rows it is given", () => {
		const before = numbers(rows);
		filterRows(rows, "ready");
		expect(numbers(rows)).toEqual(before);
	});
});

describe("sortRows", () => {
	const rows = [
		row(1, summary("ready")),
		row(2, summary("needs-changes", 3)),
		row(3),
		row(4, summary("not-eligible", 1)),
		row(5, summary("needs-changes", 5)),
		row(6, summary("ready", 2)),
	];
	const numbers = (list: readonly QueueRowView[]) => list.map((r) => r.row);

	it("keeps the order of the file", () => {
		expect(numbers(sortRows([...rows].reverse(), "row"))).toEqual([
			1, 2, 3, 4, 5, 6,
		]);
	});

	it("puts the worst verdict first, ties in file order, and rows not checked last", () => {
		expect(numbers(sortRows(rows, "verdict"))).toEqual([4, 2, 5, 1, 6, 3]);
	});

	it("puts the rows with most questions waiting first, and rows not checked last", () => {
		expect(numbers(sortRows(rows, "waiting"))).toEqual([5, 2, 6, 4, 1, 3]);
	});

	it("does not change the rows it is given", () => {
		const before = numbers(rows);
		sortRows(rows, "verdict");
		expect(numbers(rows)).toEqual(before);
	});
});

describe("nextWaitingRow", () => {
	const view = [
		row(7, summary("needs-changes", 2)),
		row(3, summary("ready")),
		row(9, summary("undecided", 1)),
		row(2),
	];

	it("finds the next row in view with questions waiting, by its number in the file", () => {
		expect(nextWaitingRow(view, 7, 1)).toBe(9);
		expect(nextWaitingRow(view, 3, 1)).toBe(9);
		expect(nextWaitingRow(view, 9, -1)).toBe(7);
	});

	it("goes round the end", () => {
		expect(nextWaitingRow(view, 9, 1)).toBe(7);
		expect(nextWaitingRow(view, 7, -1)).toBe(9);
	});

	it("starts at the first or the last when no row is current", () => {
		expect(nextWaitingRow(view, undefined, 1)).toBe(7);
		expect(nextWaitingRow(view, undefined, -1)).toBe(9);
	});

	it("is nothing when no row waits, or only the current one does", () => {
		expect(
			nextWaitingRow([row(1, summary("ready"))], undefined, 1),
		).toBeUndefined();
		expect(nextWaitingRow([row(1, summary("ready", 1))], 1, 1)).toBeUndefined();
		expect(nextWaitingRow([], undefined, 1)).toBeUndefined();
	});
});
