import { ruleById } from "../catalogue/index.ts";
import type { Answer, Result } from "../model/outcome.ts";
import type { Question } from "../model/rule.ts";
import { isProgramResult } from "./rule-info.ts";

/** The answers a person may give, with the key that gives each and the words on its button. */
export const answerChoices: readonly {
	answer: Answer;
	key: string;
	label: string;
}[] = [
	{ answer: "yes", key: "y", label: "Yes" },
	{ answer: "no", key: "n", label: "No" },
	{ answer: "unsure", key: "u", label: "Not sure" },
	{ answer: "na", key: "a", label: "Does not apply" },
];

/**
 * The question a result's rule asks of a person, waiting or not: the one the result carries (a
 * program rule's candidate, or a README in another language that a rule's English words cannot
 * judge), or an assisted rule's, from the catalogue.
 */
export function ruleQuestion(result: Result): Question | undefined {
	if (result.asks !== undefined) return { text: result.asks, evidence: [] };
	if (isProgramResult(result)) return undefined;
	const rule = ruleById.get(result.ruleId);
	return rule?.mode === "assisted" ? rule.question : undefined;
}

/**
 * The question a result asks the person, when there is one to answer: the rule asks one, and the
 * data has not decided it, or the person has already answered and may change the answer. A rule the
 * data failed by itself, and one that is not for this project, take no answer. A page that could not
 * be read here still takes one, since the person can open it.
 */
export function questionOf(result: Result): Question | undefined {
	return result.status === "review" || result.answer !== undefined
		? ruleQuestion(result)
		: undefined;
}

/** A question still waiting for any answer (one answered "not sure" is not waiting: the person has moved on). */
export function isOpen(result: Result): boolean {
	return (
		result.status === "review" &&
		result.answer === undefined &&
		questionOf(result) !== undefined
	);
}

/** The ids of every question waiting for an answer. */
export function openIds(results: readonly Result[]): Set<string> {
	return new Set(results.filter(isOpen).map((result) => result.ruleId));
}
