import { checkSubmission } from "../engine/check.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { toolVersion } from "./version.ts";

/** What the check form holds: the text of each field and the project type the person chose, if any. */
export type CheckForm = {
	codeUrl: string;
	playableUrl: string;
	screenshotUrl: string;
	description: string;
	type: ProjectType | "";
};

export const emptyForm: CheckForm = {
	codeUrl: "",
	playableUrl: "",
	screenshotUrl: "",
	description: "",
	type: "",
};

/** Where a check is: not started, under way, finished, or stopped by something nobody expected. */
export type CheckState =
	| { status: "idle" }
	| { status: "running" }
	| {
			status: "done";
			submission: Submission;
			report: Report;
			/** Kept so new answers can be applied without asking anything again. */
			facts: Facts;
	  }
	| { status: "failed"; message: string };

/** The submission a form describes: trimmed, and with only the optional fields that were filled in. */
export function submissionOf(form: CheckForm): Submission {
	const screenshotUrl = form.screenshotUrl.trim();
	const description = form.description.trim();
	return {
		codeUrl: form.codeUrl.trim(),
		playableUrl: form.playableUrl.trim(),
		...(screenshotUrl === "" ? {} : { screenshotUrl }),
		...(description === "" ? {} : { description }),
		...(form.type === "" ? {} : { types: [form.type] }),
	};
}

/** Check what the form describes. The engine reports every failed read as a result, so only a bug rejects, and that becomes a `failed` state. */
export async function checkProject(
	form: CheckForm,
	transport: Transport,
	options: { now?: () => Date } = {},
): Promise<CheckState> {
	const submission = submissionOf(form);
	try {
		const { facts, report } = await checkSubmission(submission, transport, {
			toolVersion,
			...(options.now ? { now: options.now } : {}),
		});
		return { status: "done", submission, report, facts };
	} catch (error) {
		return {
			status: "failed",
			message: error instanceof Error ? error.message : String(error),
		};
	}
}
