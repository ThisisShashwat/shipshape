import { addressKey } from "../analyse/address.ts";
import { normaliseCodeKey } from "../analyse/url.ts";
import type { Answers } from "../engine/run.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { EngineLoadError, loadEngine, loadedEngine } from "./engine.ts";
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
	| {
			status: "failed";
			message: string;
			/** The code of the checks could not be fetched (offline, say): nothing is wrong with the project or the app. */
			engineMissing?: true;
	  };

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

/** The form that holds a submission: what a person would type to check it. A single chosen type is kept, several are not (the selector takes one). */
export function formOf(submission: Submission): CheckForm {
	const [only, ...more] = submission.types ?? [];
	return {
		codeUrl: submission.codeUrl,
		playableUrl: submission.playableUrl,
		screenshotUrl: submission.screenshotUrl ?? "",
		description: submission.description ?? "",
		type: only !== undefined && more.length === 0 ? only : "",
	};
}

/**
 * What identifies a project for the answers kept about it: the repository, the Playable URL and the
 * screenshot. An answer is about what the person looked at, so a changed link is another project.
 */
export function submissionKey(submission: Submission): string {
	return [
		normaliseCodeKey(submission.codeUrl),
		addressKey(submission.playableUrl) ?? "",
		addressKey(submission.screenshotUrl ?? "") ?? "",
	].join("|");
}

export type CheckOptions = {
	now?: () => Date;
	/** The answers kept so far, by project key (see `submissionKey`). The ones for this project are applied. */
	answers?: Readonly<Record<string, Answers>>;
};

const reportOptions = (options: Pick<CheckOptions, "now">) => ({
	toolVersion,
	...(options.now ? { now: options.now } : {}),
});

/** Check what the form describes. The engine reports every failed read as a result, so only a bug rejects, and that becomes a `failed` state. */
export async function checkProject(
	form: CheckForm,
	transport: Transport,
	options: CheckOptions = {},
): Promise<CheckState> {
	const submission = submissionOf(form);
	try {
		const { checkSubmission } = await loadEngine();
		const { facts, report } = await checkSubmission(submission, transport, {
			...reportOptions(options),
			answers: options.answers?.[submissionKey(submission)] ?? {},
		});
		return { status: "done", submission, report, facts };
	} catch (error) {
		return {
			status: "failed",
			message: error instanceof Error ? error.message : String(error),
			...(error instanceof EngineLoadError ? { engineMissing: true } : {}),
		};
	}
}

export type DoneState = Extract<CheckState, { status: "done" }>;

/** A finished check with other answers applied: the same facts, so nothing is asked of any site again. The engine is loaded by then: the facts come from it. */
export function withAnswers(
	done: DoneState,
	answers: Answers,
	options: Pick<CheckOptions, "now"> = {},
): DoneState {
	return {
		...done,
		report: loadedEngine().buildReport(
			done.facts,
			answers,
			reportOptions(options),
		),
	};
}
