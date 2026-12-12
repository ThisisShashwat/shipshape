import { verdictText } from "../catalogue/verdict-text.ts";
import type { Verdict } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { everyResult } from "../report/rule-info.ts";
import { tally } from "../report/status-label.ts";
import { nextOpen } from "./questions.ts";

/** One row of the queue: its number in the file the person brought, and what was read from it. */
export type QueueRow = { row: number; submission: Submission };

/** What the table says about a checked row. It is small enough to keep between visits; the report itself is not kept. */
export type RowSummary = {
	verdict: Verdict;
	failed: number;
	warnings: number;
	/** Questions waiting for an answer. */
	waiting: number;
	/** Rules a browser could not read. */
	unreadable: number;
};

export type QueueRowView = QueueRow & { summary?: RowSummary };

export function summarise(report: Report): RowSummary {
	const counts = tally(everyResult(report));
	return {
		verdict: report.verdict,
		failed: counts.failed,
		warnings: counts.warnings,
		waiting: counts.waiting,
		unreadable: counts.unreadable,
	};
}

/** Worst first: what cannot be accepted, what needs changes, what is open, what is ready. */
export const verdictOrder: readonly Verdict[] = [
	"not-eligible",
	"needs-changes",
	"undecided",
	"ready",
];

export type Filter = "all" | "unchecked" | "waiting" | Verdict;
export type Sort = "row" | "verdict" | "waiting";

export const filters: readonly { id: Filter; label: string }[] = [
	{ id: "all", label: "All rows" },
	{ id: "waiting", label: "Waiting for your answers" },
	{ id: "unchecked", label: "Not checked yet" },
	...verdictOrder.map((verdict) => ({
		id: verdict,
		label: verdictText[verdict].label,
	})),
];

export const sorts: readonly { id: Sort; label: string }[] = [
	{ id: "row", label: "Row in the file" },
	{ id: "verdict", label: "Verdict, worst first" },
	{ id: "waiting", label: "Most questions waiting" },
];

export function filterRows(
	rows: readonly QueueRowView[],
	filter: Filter,
): QueueRowView[] {
	switch (filter) {
		case "all":
			return [...rows];
		case "unchecked":
			return rows.filter((row) => row.summary === undefined);
		case "waiting":
			return rows.filter((row) => (row.summary?.waiting ?? 0) > 0);
		default:
			return rows.filter((row) => row.summary?.verdict === filter);
	}
}

/** A stable sort: rows that tie keep their order in the file. A row not checked yet comes after the checked ones. */
export function sortRows(
	rows: readonly QueueRowView[],
	sort: Sort,
): QueueRowView[] {
	const key = (row: QueueRowView): number => {
		if (sort === "row") return row.row;
		if (!row.summary) return Number.POSITIVE_INFINITY;
		return sort === "verdict"
			? verdictOrder.indexOf(row.summary.verdict)
			: -row.summary.waiting;
	};
	return [...rows].sort((a, b) => key(a) - key(b) || a.row - b.row);
}

/** The next (or previous) row in view with questions waiting, going round the end. `current` is a row number. */
export function nextWaitingRow(
	view: readonly QueueRowView[],
	current: number | undefined,
	direction: 1 | -1,
): number | undefined {
	const waiting = new Set(
		view
			.filter((row) => (row.summary?.waiting ?? 0) > 0)
			.map((row) => String(row.row)),
	);
	const next = nextOpen(
		view.map((row) => String(row.row)),
		waiting,
		current === undefined ? undefined : String(current),
		direction,
	);
	return next === undefined ? undefined : Number(next);
}
