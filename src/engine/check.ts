import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { type GatherOptions, gather } from "./gather.ts";
import { buildReport, type ReportOptions } from "./report.ts";
import type { Answers } from "./run.ts";

export type CheckOptions = GatherOptions &
	ReportOptions & {
		/** The person's answers to assisted questions, by rule id. */
		answers?: Answers;
	};

/**
 * Check one submission: gather the facts, run the rules, build the report. The facts come back too,
 * so that new answers can be applied with `buildReport` and no new request.
 */
export async function checkSubmission(
	submission: Submission,
	transport: Transport,
	options: CheckOptions,
): Promise<{ facts: Facts; report: Report }> {
	const facts = await gather(submission, transport, options);
	const report = buildReport(facts, options.answers ?? {}, options);
	return { facts, report };
}
