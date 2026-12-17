import { projectKey } from "../analyse/project-key.ts";
import type { Answers } from "../engine/run.ts";
import type { Transport } from "../fetch/transport.ts";
import { isCalendarDate } from "../model/calendar-date.ts";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { EngineLoadError, loadEngine, loadedEngine } from "./engine.ts";
import { builtInPrograms, type ProgramSource } from "./programs.ts";
import { toolVersion } from "./version.ts";

/** What the check form holds: the text of each field and the project type the person chose, if any. */
export type CheckForm = {
	codeUrl: string;
	playableUrl: string;
	screenshotUrl: string;
	description: string;
	/** The day the same project was submitted before, `2026-11-02`: empty when it was not. */
	previousSubmissionDate: string;
	type: ProjectType | "";
};

export const emptyForm: CheckForm = {
	codeUrl: "",
	playableUrl: "",
	screenshotUrl: "",
	description: "",
	previousSubmissionDate: "",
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
	const previous = form.previousSubmissionDate.trim();
	return {
		codeUrl: form.codeUrl.trim(),
		playableUrl: form.playableUrl.trim(),
		...(screenshotUrl === "" ? {} : { screenshotUrl }),
		...(description === "" ? {} : { description }),
		...(form.type === "" ? {} : { types: [form.type] }),
		// A date control gives a real date or nothing; a saved or linked text that is not one is left out.
		...(isCalendarDate(previous) ? { previousSubmissionDate: previous } : {}),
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
		previousSubmissionDate: submission.previousSubmissionDate ?? "",
		type: only !== undefined && more.length === 0 ? only : "",
	};
}

/**
 * What identifies a project for the answers kept about it: the repository, the Playable URL and the
 * screenshot. An answer is about what the person looked at, so a changed link is another project.
 */
export function submissionKey(submission: Submission): string {
	return projectKey(submission);
}

export type CheckOptions = {
	now?: () => Date;
	/** The answers kept so far, by project key (see `submissionKey`). The ones for this project are applied. */
	answers?: Readonly<Record<string, Answers>>;
	/** The check on view. When only the project type differs from it, what it read from GitHub is not asked for again. */
	previous?: DoneState;
	/** The check goes on from `previous` (a program was chosen after it, and its rules read more): what it read is kept whatever else is the same. */
	continuing?: boolean;
	/** The id of the program whose rules are checked as well as the universal ones. Empty or absent: none. */
	program?: string;
	/** Where the pack of that program comes from. Default: the built-in packs only. */
	programs?: ProgramSource;
};

const typesKey = (types: readonly ProjectType[] | undefined): string =>
	[...(types ?? [])].sort().join(",");

/**
 * The facts of the check on view, when a new check may start from them: the same project with a
 * different type chosen, which costs one request instead of seven, or the same check carried on
 * (`continuing`). A new check of the same form is made from nothing, since the person may have
 * edited the repository to fix what it found.
 */
function factsToReuse(
	previous: DoneState | undefined,
	submission: Submission,
	continuing: boolean,
): Facts | undefined {
	if (previous === undefined) return undefined;
	const sameProject =
		submissionKey(previous.submission) === submissionKey(submission);
	const otherType =
		typesKey(previous.submission.types) !== typesKey(submission.types);
	return sameProject && (otherType || continuing) ? previous.facts : undefined;
}

/** What a report is built with: the clock and, when a program is chosen and its rules are loaded, its pack. */
function reportOptions(
	options: Pick<CheckOptions, "now" | "program" | "programs">,
) {
	const program = (options.programs ?? builtInPrograms).loaded(
		options.program ?? "",
	);
	return {
		toolVersion,
		...(options.now ? { now: options.now } : {}),
		...(program ? { program } : {}),
	};
}

/** Check what the form describes. The engine reports every failed read as a result, so only a bug rejects, and that becomes a `failed` state. */
export async function checkProject(
	form: CheckForm,
	transport: Transport,
	options: CheckOptions = {},
): Promise<CheckState> {
	const submission = submissionOf(form);
	const previous = factsToReuse(
		options.previous,
		submission,
		options.continuing === true,
	);
	try {
		const { checkSubmission } = await loadEngine();
		// Awaited here so that `reportOptions` finds the pack loaded: a program that could not be
		// loaded is a failed check, never a check that quietly leaves its rules out.
		if (options.program) {
			await (options.programs ?? builtInPrograms).load(options.program);
		}
		const { facts, report } = await checkSubmission(submission, transport, {
			...reportOptions(options),
			answers: options.answers?.[submissionKey(submission)] ?? {},
			...(previous === undefined ? {} : { previous }),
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
	options: Pick<CheckOptions, "now" | "program" | "programs"> = {},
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
