import type { Verdict } from "../model/outcome.ts";

/**
 * What each verdict says, in words, for the reports and the review comment. The verdicts mirror the
 * three outcomes of a spot-check in the guidelines (section 15 of docs/ship-requirements.md) and add
 * `undecided`, shipshape's own state for a check that could not be finished.
 */
export const verdictText: Record<
	Verdict,
	{
		label: string;
		/** What the verdict means for this project. */
		summary: string;
		/** What happens next: the resubmission line of the guidelines, or how to finish an open check. */
		next: string;
	}
> = {
	ready: {
		label: "Ready",
		summary:
			"No required rule failed, and nothing is waiting for a person to look at it.",
		next: "Nothing needs to change. Keep the Playable URL working until the project has been reviewed.",
	},
	"needs-changes": {
		label: "Needs changes",
		summary: "At least one required rule is not met.",
		next: "Once these are fixed, the project can be resubmitted.",
	},
	"not-eligible": {
		label: "Not eligible",
		summary: "The project cannot be submitted as it stands.",
		next: "It should not be resubmitted unless a spot-checker allows it.",
	},
	undecided: {
		label: "Undecided",
		summary:
			"No required rule failed, but some could not be decided yet, so this is not a pass.",
		next: "Answer the open questions, or run the command line tool, which can read pages that a browser is not allowed to read, and check again.",
	},
};
