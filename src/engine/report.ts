import type { Facts } from "../model/facts.ts";
import type { Result, Status } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import { type Answers, run } from "./run.ts";
import { decideVerdict } from "./verdict.ts";

export type ReportOptions = {
	/** The version of the tool that made the report. The engine does not know it: the shell passes it in. */
	toolVersion: string;
	/** The clock, for `generatedAt` and for the checks; tests fix it. */
	now?: () => Date;
};

export function countStatuses(
	results: readonly Result[],
): Record<Status, number> {
	const counts: Record<Status, number> = {
		pass: 0,
		fail: 0,
		warn: 0,
		review: 0,
		na: 0,
	};
	for (const result of results) counts[result.status] += 1;
	return counts;
}

/** The rules that could not be decided here, each with the reason (a browser limit, a rate limit, a missing page). */
export function notChecked(results: readonly Result[]): Report["notChecked"] {
	return results.flatMap(({ ruleId, review }) =>
		review?.kind === "unavailable" && review.why
			? [{ ruleId, why: review.why }]
			: [],
	);
}

/**
 * Run every rule on the facts with the person's answers and put everything into a report: the
 * results, the counts, the verdict and why it may be open, what could not be checked. Answers can
 * change and this can be called again on the same facts, with no new request.
 */
export function buildReport(
	facts: Facts,
	answers: Answers,
	options: ReportOptions,
): Report {
	const now = (options.now ?? (() => new Date()))();
	const { results, notImplemented } = run(facts, answers, now);
	const { verdict, open } = decideVerdict({
		results,
		notImplemented,
		typeKnown: facts.types.chosen.length > 0,
	});
	return {
		schemaVersion: 1,
		tool: { name: "shipshape", version: options.toolVersion },
		generatedAt: now.toISOString(),
		submission: facts.submission,
		types: {
			chosen: facts.types.chosen,
			detected: facts.types.detected,
			overridden: facts.types.overridden,
			confidence: facts.types.confidence,
		},
		results,
		counts: countStatuses(results),
		verdict,
		open,
		notImplemented,
		notChecked: notChecked(results),
		...(facts.rateLimit ? { rateLimit: facts.rateLimit } : {}),
	};
}
