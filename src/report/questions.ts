import { ruleById } from "../catalogue/index.ts";
import type { Answer, Result } from "../model/outcome.ts";
import type { Question } from "../model/rule.ts";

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
 * The question a result asks the person, when there is one to answer: the rule is assisted, and the
 * data has not decided it, or the person has already answered and may change the answer. A rule the
 * data failed by itself, and one that is not for this project, take no answer. A page that could not
 * be read here still takes one, since the person can open it.
 */
export function questionOf(result: Result): Question | undefined {
	const rule = ruleById.get(result.ruleId);
	if (rule?.mode !== "assisted" || !rule.question) return undefined;
	return result.status === "review" || result.answer !== undefined
		? rule.question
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
