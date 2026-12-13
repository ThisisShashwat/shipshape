import { loadChecks } from "../checks/registry.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { type GatherOptions, gather } from "./gather.ts";
import { loadProgramEvaluator } from "./program.ts";
import { buildReport, type ReportOptions } from "./report.ts";
import type { Answers } from "./run.ts";

export type CheckOptions = Omit<GatherOptions, "onTypes"> &
	ReportOptions & {
		/** The person's answers to assisted questions, by rule id. */
		answers?: Answers;
	};

/**
 * Check one submission: gather the facts, run the rules, build the report. The checks for the
 * project's types are fetched as soon as the types are known, beside the rest of the reads (a
 * file that cannot be fetched fails the check with an `EngineLoadError`, after the reads). The
 * facts come back too, so that new answers can be applied with `buildReport` and no new request.
 */
export async function checkSubmission(
	submission: Submission,
	transport: Transport,
	options: CheckOptions,
): Promise<{ facts: Facts; report: Report }> {
	const facts = await gather(submission, transport, {
		...options,
		onTypes: (types) => void loadChecks(types).catch(() => undefined),
	});
	await loadChecks(facts.types.chosen);
	if (options.program) await loadProgramEvaluator();
	const report = buildReport(facts, options.answers ?? {}, options);
	return { facts, report };
}
