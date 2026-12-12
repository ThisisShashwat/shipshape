import type { Verdict } from "../model/outcome.ts";

/** What a piece of terminal text can look like. Status is always said in words as well, never by a look alone. */
export type Look = "bold" | "dim" | "red" | "green" | "yellow" | "cyan";

/**
 * Applies looks to a text. The report layer does not know how: the command line passes a function
 * that writes colour codes, or `plain`, which writes none.
 */
export type Style = (looks: readonly Look[], text: string) => string;

export const plain: Style = (_looks, text) => text;

/** How a verdict is shown: green for ready, red for a project that cannot go as it is, yellow while it is open. */
export const verdictLooks: Record<Verdict, Look[]> = {
	ready: ["bold", "green"],
	"needs-changes": ["bold", "red"],
	"not-eligible": ["bold", "red"],
	undecided: ["bold", "yellow"],
};
