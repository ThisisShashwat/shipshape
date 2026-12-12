import { csvParseRows } from "d3-dsv";
import { describe, expect, it } from "vitest";
import {
	type RowSummary,
	summariseRow,
	summaryCsv,
	summaryText,
} from "./batch-summary.ts";
import type { Style } from "./style.ts";
import { reportOf, result } from "./test-report.ts";

// Synthetic summaries and reports: hand-made, not recorded.
const counts = (more: Partial<RowSummary["counts"]> = {}) => ({
	failed: 0,
	warnings: 0,
	waiting: 0,
	unreadable: 0,
	passed: 0,
	notApplicable: 0,
	...more,
});

const rows: RowSummary[] = [
	{
		row: 2,
		codeUrl: "https://github.com/a/two",
		verdict: "needs-changes",
		counts: counts({
			failed: 2,
			warnings: 3,
			waiting: 15,
			unreadable: 1,
			passed: 33,
			notApplicable: 58,
		}),
	},
	{
		row: 1,
		codeUrl: "https://github.com/a/one",
		verdict: "ready",
		counts: counts({ passed: 60, notApplicable: 51 }),
	},
	{
		row: 3,
		codeUrl: "https://github.com/a/three",
		verdict: "undecided",
		counts: counts({ waiting: 4 }),
	},
];

/** The first row of the test with another Code URL. */
const withUrl = (codeUrl: string): RowSummary => ({
	row: 2,
	verdict: "ready",
	counts: counts(),
	codeUrl,
});

/** One cell of the first line of data, as a program that reads the CSV gets it. */
const cellOf = (csv: string, column: number): string | undefined =>
	csvParseRows(csv)[1]?.[column];

describe("summariseRow", () => {
	it("keeps the row, the Code URL, the verdict and the counts of a report, and nothing else", () => {
		const report = reportOf("needs-changes", [
			result("HIST-MULTI", "fail"),
			result("README-TECH", "warn"),
			result("CODE-PUBLIC", "pass"),
			result("HW-BOM", "na"),
		]);
		expect(summariseRow(7, report)).toEqual({
			row: 7,
			codeUrl: "https://github.com/someone/project",
			verdict: "needs-changes",
			counts: counts({ failed: 1, warnings: 1, passed: 1, notApplicable: 1 }),
		});
	});
});

describe("summaryCsv", () => {
	it("has a header and one line for each row, in the order of the rows", () => {
		expect(summaryCsv(rows)).toBe(
			[
				"row,code_url,verdict,failed,warnings,waiting,unreadable,passed,not_applicable",
				"1,https://github.com/a/one,ready,0,0,0,0,60,51",
				"2,https://github.com/a/two,needs-changes,2,3,15,1,33,58",
				"3,https://github.com/a/three,undecided,0,0,4,0,0,0",
				"",
			].join("\n"),
		);
	});

	it("is only a header for no rows", () => {
		expect(summaryCsv([])).toBe(
			"row,code_url,verdict,failed,warnings,waiting,unreadable,passed,not_applicable\n",
		);
	});

	it("quotes a cell that holds a comma or a quote", () => {
		const csv = summaryCsv([withUrl('https://github.com/a/b,"c"')]);
		expect(csv).toContain('"https://github.com/a/b,""c"""');
		expect(cellOf(csv, 1)).toBe('https://github.com/a/b,"c"');
	});

	it.each([
		'=HYPERLINK("http://x.test")',
		"+1+1",
		"-2+3",
		"@SUM(A1)",
		"\tcmd",
		"\rcmd",
	])(
		"puts a quote before %j, which a spreadsheet would run as a formula",
		(codeUrl) => {
			expect(cellOf(summaryCsv([withUrl(codeUrl)]), 1)).toBe(`'${codeUrl}`);
		},
	);

	it("does not change an ordinary address", () => {
		expect(summaryCsv(rows)).toContain(",https://github.com/a/one,");
		expect(summaryCsv(rows)).not.toContain("'https");
	});
});

describe("summaryText", () => {
	it("is a table with a line for each row, numbers on the right, and totals", () => {
		expect(summaryText(rows, 3)).toBe(
			[
				"Row  Verdict        Fail  Warn  Wait  Unread  Pass  Code URL",
				"  1  Ready             0     0     0       0    60  https://github.com/a/one",
				"  2  Needs changes     2     3    15       1    33  https://github.com/a/two",
				"  3  Undecided         0     0     4       0     0  https://github.com/a/three",
				"",
				"3 of 3 rows checked: 1 ready, 1 needs changes, 0 not eligible, 1 undecided.",
				"",
			].join("\n"),
		);
	});

	it("says where a run stopped and when to try again", () => {
		const text = summaryText(rows.slice(0, 2), 5, {
			row: 3,
			why: { reason: "rate-limited", resetAt: "2026-12-12T13:00:00Z" },
		});
		expect(text).toContain("2 of 5 rows checked:");
		expect(text).toContain(
			"Stopped before row 3: GitHub's request limit is used up until 2026-12-12 13:00 UTC.",
		);
	});

	it("styles the verdict of each row by its meaning", () => {
		const tagged: Style = (looks, text) => `<${looks.join("+")}>${text}</>`;
		const text = summaryText(rows, 3, undefined, tagged);
		expect(text).toContain(`<bold+green>${"Ready".padEnd(13)}</>`);
		expect(text).toContain("<bold+red>Needs changes</>");
		expect(text).toContain(`<bold+yellow>${"Undecided".padEnd(13)}</>`);
	});

	it("cuts a long Code URL", () => {
		const text = summaryText(
			[withUrl(`https://github.com/a/${"x".repeat(200)}`)],
			1,
		);
		expect(text).toContain("...");
		expect(text.split("\n")[1]?.length).toBeLessThan(140);
	});

	it("is the same text every time", () => {
		expect(summaryText(rows, 3)).toBe(summaryText(rows, 3));
	});
});
