import { readmeThresholds } from "../catalogue/thresholds.ts";
import type { Source } from "../model/fact.ts";
import type { Facts, ReadmeFacts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { TemplateMatch } from "../model/readme.ts";
import { gathered, unreadable } from "./unreadable.ts";

export type ReadmeRead =
	| { readme: ReadmeFacts; source: Source }
	| { stop: Outcome };

/**
 * The README a rule reads, or the outcome that ends the rule early. A repository with no README
 * fails `README-PRESENT` once; the rules that read the README step aside instead of failing too,
 * so one missing file is one change in the review comment, not six. A repository that could not be
 * read at all is the repository's problem, not the README's.
 */
export function readReadme(facts: Facts): ReadmeRead {
	const fact = gathered(facts.readme, "The README");
	if (fact.ok) return { readme: fact.value, source: fact.source };
	if (facts.repo !== undefined && !facts.repo.ok) {
		return { stop: unreadable("The repository", facts.repo) };
	}
	if (fact.why.reason === "not-found") {
		return {
			stop: {
				kind: "notApplicable",
				summary:
					"The repository has no README (see README-PRESENT), so there is nothing to read here.",
			},
		};
	}
	return { stop: unreadable("The README", fact) };
}

/** The README is the unchanged text of a starter: mostly its words, or no prose of its own. */
export function isStarterText(match: TemplateMatch | undefined): boolean {
	return (
		match !== undefined &&
		(match.overlap >= readmeThresholds.templateOverlap ||
			match.ownProseWords === 0)
	);
}

const longestExcerpt = 200;

/** A passage cut to a length that fits in a report. */
export function excerpt(text: string): string {
	const flat = text.replace(/\s+/g, " ").trim();
	return flat.length <= longestExcerpt
		? flat
		: `${flat.slice(0, longestExcerpt)}...`;
}
