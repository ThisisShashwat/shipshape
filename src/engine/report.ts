import type { Facts } from "../model/facts.ts";
import type { Result } from "../model/outcome.ts";
import type { ProgramPack } from "../model/program.ts";
import type { Report } from "../model/report.ts";
import { runProgram } from "./program.ts";
import { type Answers, run } from "./run.ts";
import { countStatuses } from "./status.ts";
import { decideVerdict } from "./verdict.ts";

export type ReportOptions = {
	/** The version of the tool that made the report. The engine does not know it: the shell passes it in. */
	toolVersion: string;
	/** The clock, for `generatedAt` and for the checks; tests fix it. */
	now?: () => Date;
	/** A program's rules to check the project against as well as the universal ones. */
	program?: ProgramPack;
};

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
	const program =
		options.program && runProgram(options.program, facts, answers);
	const { verdict, open } = decideVerdict({
		results: [...results, ...(program?.results ?? [])],
		packLevels: new Map(
			program?.results.map(({ ruleId, level }) => [ruleId, level]),
		),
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
		notChecked: notChecked([...results, ...(program?.results ?? [])]),
		...(program ? { program } : {}),
		...(facts.rateLimit ? { rateLimit: facts.rateLimit } : {}),
	};
}
