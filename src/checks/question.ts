import type { Evidence, Outcome } from "../model/outcome.ts";

/**
 * The outcome of an assisted rule that needs a person: a summary and the evidence, each as a label
 * and a value, in the order of the catalogue question's evidence labels. `url` makes one item a link
 * the person can open (the item at that position).
 */
export const question = (
	summary: string,
	evidence: [string, string][],
	url?: { at: number; address: string },
): Outcome => ({
	kind: "needsPerson",
	summary,
	evidence: evidence.map(
		([label, value], position): Evidence =>
			url && position === url.at
				? { label, value, url: url.address }
				: { label, value },
	),
});
