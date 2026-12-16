import { verdictText } from "../catalogue/verdict-text.ts";
import type { Report } from "../model/report.ts";
import { reviewComment } from "../report/comment.ts";
import { escapeText } from "../report/markdown-text.ts";
import type { QueueRowView } from "./queue-view.ts";

/** A row as shown, with the report of this visit's check of it. A row checked in an earlier visit has none: its facts are not kept. */
export type CommentRow = Pick<QueueRowView, "row" | "submission"> & {
	report?: Report;
};

const plural = (count: number, one: string, many: string) =>
	count === 1 ? one : many;

function rowText({ row, submission, report }: CommentRow): string {
	const heading = `## Row ${row}: ${escapeText(submission.codeUrl)}`;
	return report
		? `${heading}\n\nVerdict: ${verdictText[report.verdict].label}\n\n${reviewComment(report).trimEnd()}`
		: `${heading}\n\nNot checked in this visit, so there is no comment. Check the rows, then download the comments again.`;
}

/** The comment drafted for each row of the table as shown: one Markdown file, a heading for each row. Nothing is written for a row that has no report. */
export function queueComments(rows: readonly CommentRow[]): string {
	const written = rows.filter((row) => row.report).length;
	const summary = `${rows.length} ${plural(rows.length, "row", "rows")}: ${written} with a comment, ${rows.length - written} not checked in this visit.`;
	return `${["# Review comments", summary, ...rows.map(rowText)].join("\n\n")}\n`;
}
