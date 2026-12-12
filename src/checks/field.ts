import type { Submission } from "../model/submission.ts";
import type { Check } from "./context.ts";

const longestShown = 200;

function shown(text: string): string {
	return text.length <= longestShown
		? text
		: `${text.slice(0, longestShown)}...`;
}

/** A field is given when it is not empty after trimming. */
function fieldCheck(
	label: string,
	pick: (submission: Submission) => string | undefined,
	noun: string,
): Check {
	return ({ facts }) => {
		const text = pick(facts.submission)?.trim() ?? "";
		if (text === "") {
			return {
				kind: "notMet",
				summary: `No ${noun} was given.`,
				evidence: [{ label, value: "(empty)" }],
			};
		}
		return {
			kind: "met",
			summary: `A ${noun} is given.`,
			evidence: [{ label, value: shown(text) }],
		};
	};
}

export const fieldChecks: Record<string, Check> = {
	"FIELD-CODE-URL": fieldCheck("Code URL", (s) => s.codeUrl, "Code URL"),
	"FIELD-PLAY-URL": fieldCheck(
		"Playable URL",
		(s) => s.playableUrl,
		"Playable URL",
	),
	"FIELD-SHOT": fieldCheck(
		"Screenshot",
		(s) => s.screenshotUrl,
		"screenshot link",
	),
	"FIELD-DESC": fieldCheck("Description", (s) => s.description, "description"),
};
