import { csvFormatRows } from "d3-dsv";
import { spreadsheetSafe, summaryColumns } from "../report/batch-summary.ts";
import type { QueueRowView } from "./queue-view.ts";

/** The first seven columns of the command line's `summary.csv`, with the same names. */
const columns = summaryColumns.slice(0, 7);

const noCounts = ["", "", "", ""];

/** The table as shown, filter and sort applied, as CSV: one line for each row. A row not checked yet has only its number and Code URL. */
export function queueCsv(rows: readonly QueueRowView[]): string {
	const lines = rows.map(({ row, submission, summary }) => [
		String(row),
		spreadsheetSafe(submission.codeUrl),
		summary?.verdict ?? "",
		...(summary
			? [
					summary.failed,
					summary.warnings,
					summary.waiting,
					summary.unreadable,
				].map(String)
			: noCounts),
	]);
	return `${csvFormatRows([[...columns], ...lines])}\n`;
}
