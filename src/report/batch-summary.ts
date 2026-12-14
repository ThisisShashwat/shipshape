import { csvFormatRows } from "d3-dsv";
import { verdictText } from "../catalogue/verdict-text.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Why } from "../model/fact.ts";
import type { Verdict } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import { oneLine } from "./plain-text.ts";
import { everyResult } from "./rule-info.ts";
import { type Tally, tally } from "./status-label.ts";
import { plain, type Style, verdictLooks } from "./style.ts";

/** What a batch keeps of each row: which project it was, the verdict and how the results came out. No reports, and no personal data: it has no field for any. */
export type RowSummary = {
	row: number;
	codeUrl: string;
	verdict: Verdict;
	counts: Tally;
};

export function summariseRow(row: number, report: Report): RowSummary {
	return {
		row,
		codeUrl: report.submission.codeUrl,
		verdict: report.verdict,
		counts: tally(everyResult(report)),
	};
}

/** The columns of `summary.csv`. The web app's Queue file keeps the first seven (it has no counts of passed or inapplicable rules). */
export const summaryColumns = [
	"row",
	"code_url",
	"verdict",
	"failed",
	"warnings",
	"waiting",
	"unreadable",
	"passed",
	"not_applicable",
] as const;

/**
 * A cell that a spreadsheet would run as a formula (it starts with `=`, `+`, `-`, `@`, a tab or a
 * return) gets a quote in front of it. A Code URL comes from a file somebody else wrote.
 */
export function spreadsheetSafe(value: string): string {
	return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** The summary of a batch as a CSV, one line for each row: the verdict and the counts. The rows are in the order of their numbers. */
export function summaryCsv(rows: readonly RowSummary[]): string {
	const lines = [...rows]
		.sort((a, b) => a.row - b.row)
		.map(({ row, codeUrl, verdict, counts }) => [
			String(row),
			spreadsheetSafe(codeUrl),
			verdict,
			String(counts.failed),
			String(counts.warnings),
			String(counts.waiting),
			String(counts.unreadable),
			String(counts.passed),
			String(counts.notApplicable),
		]);
	return `${csvFormatRows([[...summaryColumns], ...lines])}\n`;
}

const headings = [
	"Row",
	"Verdict",
	"Fail",
	"Warn",
	"Wait",
	"Unread",
	"Pass",
	"Code URL",
];
const urlLimit = 70;

function tableLines(rows: readonly RowSummary[], style: Style): string[] {
	const cells = rows.map(({ row, codeUrl, verdict, counts }) => [
		String(row),
		verdictText[verdict].label,
		String(counts.failed),
		String(counts.warnings),
		String(counts.waiting),
		String(counts.unreadable),
		String(counts.passed),
		oneLine(codeUrl, urlLimit),
	]);
	const widths = headings.map((heading, at) =>
		Math.max(heading.length, ...cells.map((line) => line[at]?.length ?? 0)),
	);
	const pad = (text: string, at: number) =>
		at === 0 || (at >= 2 && at <= 6)
			? text.padStart(widths[at] ?? 0)
			: text.padEnd(widths[at] ?? 0);
	return [
		headings.map(pad).join("  ").trimEnd(),
		...cells.map((line, index) => {
			const verdict = rows[index]?.verdict;
			return line
				.map((text, at) =>
					at === 1 && verdict
						? style(verdictLooks[verdict], pad(text, at))
						: pad(text, at),
				)
				.join("  ")
				.trimEnd();
		}),
	];
}

const verdictsInOrder: Verdict[] = [
	"ready",
	"needs-changes",
	"not-eligible",
	"undecided",
];

function totalsLine(rows: readonly RowSummary[], of: number): string {
	const counts = verdictsInOrder.map(
		(verdict) =>
			`${rows.filter((r) => r.verdict === verdict).length} ${verdictText[verdict].label.toLowerCase()}`,
	);
	return `${rows.length} of ${of} rows checked: ${counts.join(", ")}.`;
}

/**
 * The summary of a batch for a terminal: a table with one line for each row, and the totals. `of` is
 * how many rows the file has; when a run stopped before the last one, `stopped` says where and why.
 */
export function summaryText(
	rows: readonly RowSummary[],
	of: number,
	stopped?: { row: number; why: Why },
	style: Style = plain,
): string {
	const ordered = [...rows].sort((a, b) => a.row - b.row);
	const lines = [
		...tableLines(ordered, style),
		"",
		totalsLine(ordered, of),
		...(stopped
			? [`Stopped before row ${stopped.row}: ${whyText(stopped.why)}.`]
			: []),
	];
	return `${lines.join("\n")}\n`;
}
