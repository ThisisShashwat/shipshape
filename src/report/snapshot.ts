import type { Status, Verdict } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import { everyResult } from "./rule-info.ts";

/** What is kept of a check to compare a later one with: when it was made, its verdict and the status of every rule. */
export type Snapshot = {
	/** An ISO time. */
	at: string;
	verdict: Verdict;
	statuses: Record<string, Status>;
};

export function snapshotOf(report: Report): Snapshot {
	return {
		at: report.generatedAt,
		verdict: report.verdict,
		statuses: Object.fromEntries(
			everyResult(report).map((result) => [result.ruleId, result.status]),
		),
	};
}
