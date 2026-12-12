import { whyText } from "../catalogue/why-text.ts";
import type { Fact, Source, Why } from "../model/fact.ts";
import type { Outcome } from "../model/outcome.ts";

/**
 * A fact a rule needs that the gatherer left out is a mistake in the rule's `needs`, not something
 * the person can fix, so it stops loudly instead of turning into a result.
 */
export function gathered<T>(fact: Fact<T> | undefined, name: string): Fact<T> {
	if (fact === undefined) {
		throw new Error(`${name} was not gathered: add it to the rule's needs`);
	}
	return fact;
}

/**
 * What a rule says when a fact it needs could not be read: `unavailable`, with the reason in plain
 * words and the place to look. A Code URL that is not a repository link is not a failure to read
 * anything; it is `CODE-URL-VALID`'s to report, so the rule steps aside with `notApplicable`.
 */
export function unreadable(
	label: string,
	fact: { why: Why; source: Source },
): Outcome {
	const text = whyText(fact.why);
	if (fact.why.reason === "invalid-link") {
		return {
			kind: "notApplicable",
			summary: `${label} was not read: ${text}.`,
		};
	}
	return {
		kind: "unavailable",
		why: fact.why,
		summary: `${label} could not be read: ${text}.`,
		evidence: [
			{ label, value: text, url: fact.source.url, source: fact.source },
		],
	};
}
