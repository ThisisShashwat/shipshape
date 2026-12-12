import { whyText } from "../catalogue/why-text.ts";
import type { Facts } from "../model/facts.ts";
import type { ReadmeSummary } from "../model/readme.ts";

/** What the README gave, or why it gave nothing: a missing README and one that could not be read read differently. */
export type Readme = {
	text: string;
	summary?: ReadmeSummary;
	/** Set when there is no text to read from. */
	missing?: string;
};

/**
 * The README for a rule that can still say something without it (a question's evidence, a search
 * for words): its text, or the reason there is none, in words for evidence.
 */
export function readmeOf(facts: Facts): Readme {
	const readme = facts.readme;
	if (readme === undefined)
		return { text: "", missing: "the README was not read" };
	if (readme.ok) {
		return { text: readme.value.text, summary: readme.value.summary };
	}
	return {
		text: "",
		missing:
			readme.why.reason === "not-found"
				? "the repository has no README"
				: `the README could not be read (${whyText(readme.why)})`,
	};
}

/** Items joined for evidence, the rest counted: `a; b; and 3 more`. */
export const list = (items: readonly string[], most = 4): string =>
	items.length <= most
		? items.join("; ")
		: `${items.slice(0, most).join("; ")}; and ${items.length - most} more`;
