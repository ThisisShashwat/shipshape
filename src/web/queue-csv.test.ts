import { describe, expect, it } from "vitest";
import { summaryCsv } from "../report/batch-summary.ts";
import { queueCsv } from "./queue-csv.ts";
import { filterRows, type QueueRowView, sortRows } from "./queue-view.ts";

// Synthetic: the rows are made by hand.
const row = (
	n: number,
	codeUrl: string,
	summary?: QueueRowView["summary"],
): QueueRowView => ({
	row: n,
	submission: { codeUrl, playableUrl: "" },
	...(summary ? { summary } : {}),
});

const readyRow = row(1, "https://github.com/a/ready", {
	verdict: "ready",
	failed: 0,
	warnings: 1,
	waiting: 0,
	unreadable: 0,
});
const changesRow = row(2, "https://github.com/a/changes", {
	verdict: "needs-changes",
	failed: 3,
	warnings: 2,
	waiting: 4,
	unreadable: 5,
});
const uncheckedRow = row(3, "https://github.com/a/new");

describe("queueCsv", () => {
	it("writes a header and a line for each row, a row not checked yet with only its number and URL", () => {
		expect(queueCsv([readyRow, changesRow, uncheckedRow])).toBe(
			[
				"row,code_url,verdict,failed,warnings,waiting,unreadable",
				"1,https://github.com/a/ready,ready,0,1,0,0",
				"2,https://github.com/a/changes,needs-changes,3,2,4,5",
				"3,https://github.com/a/new,,,,,",
				"",
			].join("\n"),
		);
	});

	it("has the header of the command line's summary file, as far as it goes", () => {
		const header = (text: string) => text.split("\n")[0] ?? "";
		expect(header(summaryCsv([]))).toContain(header(queueCsv([])));
		expect(header(queueCsv([]))).toBe(
			"row,code_url,verdict,failed,warnings,waiting,unreadable",
		);
	});

	it("keeps the quoting of a Code URL that a spreadsheet would run, and of one with a comma", () => {
		const csv = queueCsv([
			row(1, '=HYPERLINK("http://example.test")'),
			row(2, "https://example.test/a,b"),
		]);
		expect(csv).toContain('1,"\'=HYPERLINK(""http://example.test"")",,,,,');
		expect(csv).toContain('2,"https://example.test/a,b",,,,,');
	});

	it("writes the rows in the order and the filter it is given", () => {
		const rows = [readyRow, changesRow, uncheckedRow];
		const shown = sortRows(filterRows(rows, "all"), "verdict");
		const lines = queueCsv(shown).trim().split("\n").slice(1);
		expect(lines.map((line) => line.split(",")[0])).toEqual(["2", "1", "3"]);
		const filtered = queueCsv(filterRows(rows, "waiting")).trim().split("\n");
		expect(filtered).toHaveLength(2);
		expect(filtered[1]).toContain("needs-changes");
	});
});
