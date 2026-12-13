import { normaliseCodeKey } from "../analyse/url.ts";
import { areaTitles } from "../catalogue/describe.ts";
import { ruleById } from "../catalogue/index.ts";
import { isCalendarDate } from "../model/calendar-date.ts";
import type { Why } from "../model/fact.ts";
import type { Result } from "../model/outcome.ts";
import type { ProgramReport } from "../model/report.ts";
import { type Area, areas } from "../model/rule.ts";
import type { Submission } from "../model/submission.ts";
import { byAttention } from "../report/status-label.ts";

/** Whether the reason is one only a browser has: the same page can be read by the command line tool. */
export function isBrowserLimit(why: Why | undefined): boolean {
	return (
		why?.reason === "browser-cors" ||
		why?.reason === "browser-mixed-content" ||
		why?.reason === "browser-unreachable"
	);
}

export type RowLabel = {
	/** `checked` was decided from data, `answered` by the person, `needs-answer` waits for the person, `not-readable` could not be read. */
	kind: "checked" | "answered" | "needs-answer" | "not-readable";
	text: string;
};

/** The labels of a result row. A status is never the only thing a row says. */
export function rowLabel(result: Result): RowLabel {
	if (result.answer) return { kind: "answered", text: "Answered by you" };
	if (result.status !== "review") return { kind: "checked", text: "Checked" };
	if (result.review?.kind !== "unavailable") {
		return { kind: "needs-answer", text: "Needs your answer" };
	}
	return {
		kind: "not-readable",
		text: isBrowserLimit(result.review.why)
			? "Could not be read in this browser"
			: "Could not be read",
	};
}

/** The results that could not be read only because this is a browser. */
export function unreadableHere(results: readonly Result[]): Result[] {
	return results.filter(
		(result) =>
			result.status === "review" &&
			result.review?.kind === "unavailable" &&
			isBrowserLimit(result.review.why),
	);
}

export type ResultGroup = {
	key: Area | "other";
	title: string;
	results: Result[];
};

/** A rule that is not for this kind of project. One the person said does not apply stays in view, so the answer can be changed. */
export const isOtherKind = (result: Result) =>
	result.status === "na" && result.answer === undefined;

/** The results of a program's pack that apply to the project, with what needs attention first, as the page shows them. */
export function applyingResults(program: ProgramReport): Result[] {
	return byAttention(program.results.filter((result) => !isOtherKind(result)));
}

/**
 * The results that apply, grouped by area in the order of the guidelines with what needs attention
 * first, and the ones written for other kinds of project apart. A result of a rule the catalogue
 * does not know goes under "Other", never missing.
 */
export function groupResults(results: readonly Result[]): {
	groups: ResultGroup[];
	notApplicable: Result[];
} {
	const applicable = results.filter((result) => !isOtherKind(result));
	const groups: ResultGroup[] = [
		...areas.map((area) => ({
			key: area,
			title: areaTitles[area],
			results: byAttention(
				applicable.filter(
					(result) => ruleById.get(result.ruleId)?.area === area,
				),
			),
		})),
		{
			key: "other" as const,
			title: "Other",
			results: byAttention(
				applicable.filter((result) => !ruleById.has(result.ruleId)),
			),
		},
	];
	return {
		groups: groups.filter((group) => group.results.length > 0),
		notApplicable: results.filter(isOtherKind),
	};
}

/** An address as one shell word: parsed, so a quote, a dollar sign or a backtick is written as a percent code. */
function shellWord(address: string): string | undefined {
	try {
		const href = new URL(address).href.replace(
			/[$`!;"\\]/g,
			(char) =>
				`%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
		);
		return `"${href}"`;
	} catch {
		return undefined;
	}
}

/** The repository as a word for a file name: `github-com-owner-repo`, empty when the address has nothing to say. */
function repositorySlug(submission: Submission): string {
	return normaliseCodeKey(submission.codeUrl)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80);
}

/** The name of the downloaded report: `shipshape-github-com-owner-repo.json`, from the repository only. */
export function reportFilename(submission: Submission): string {
	return `shipshape-${repositorySlug(submission) || "report"}.json`;
}

/** The name of the downloaded answers: `shipshape-answers-github-com-owner-repo.json`. */
export function answersFilename(submission: Submission): string {
	return `shipshape-answers-${repositorySlug(submission) || "project"}.json`;
}

/** The command line check of the same submission, for the rules a browser may not read, with the program's rules when one was chosen. */
export function cliCommand(submission: Submission, program?: string): string {
	const parts = ["node dist-cli/shipshape.mjs check"];
	parts.push(shellWord(submission.codeUrl) ?? "<code-url>");
	const playable = shellWord(submission.playableUrl);
	if (playable) parts.push("--playable", playable);
	const screenshot = shellWord(submission.screenshotUrl ?? "");
	if (screenshot) parts.push("--screenshot", screenshot);
	if (submission.types?.length)
		parts.push("--type", submission.types.join(","));
	if (isCalendarDate(submission.previousSubmissionDate ?? "")) {
		parts.push("--previous", submission.previousSubmissionDate as string);
	}
	if (program) parts.push("--program", program);
	return parts.join(" ");
}
