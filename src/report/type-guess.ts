import type { Report } from "../model/report.ts";

/**
 * Whether the project type is a guess that could be wrong: detected from the repository, not chosen
 * by the person, with less than high confidence. A report says then how to set the type, since the
 * rules for a kind of project follow from it. A type nobody knows has its own message.
 */
export function isUncertainGuess(types: Report["types"]): boolean {
	return (
		!types.overridden && types.chosen.length > 0 && types.confidence !== "high"
	);
}
