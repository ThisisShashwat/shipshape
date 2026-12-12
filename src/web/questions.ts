import { ruleById } from "../catalogue/index.ts";
import type { Answer, Result } from "../model/outcome.ts";
import type { Question } from "../model/rule.ts";
import { groupResults } from "./results.ts";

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

/** The ids of the results in the order the page shows them. */
export function shownOrder(results: readonly Result[]): string[] {
	return groupResults(results).groups.flatMap((group) =>
		group.results.map((result) => result.ruleId),
	);
}

/** One step through the shown results, stopping at the ends. With nothing current it starts at the first or the last. */
export function step(
	order: readonly string[],
	current: string | undefined,
	direction: 1 | -1,
): string | undefined {
	if (order.length === 0) return undefined;
	const index = current === undefined ? -1 : order.indexOf(current);
	if (index === -1) return direction === 1 ? order[0] : order.at(-1);
	return order[Math.min(order.length - 1, Math.max(0, index + direction))];
}

/** The next (or previous) question waiting for an answer, going round the end, or undefined when none is. */
export function nextOpen(
	order: readonly string[],
	open: ReadonlySet<string>,
	current: string | undefined,
	direction: 1 | -1,
): string | undefined {
	const at = current === undefined ? -1 : order.indexOf(current);
	// With nothing current, going forward starts before the first and going back after the last.
	const start = at === -1 ? (direction === 1 ? -1 : order.length) : at;
	for (let offset = 1; offset <= order.length; offset += 1) {
		const index =
			(((start + direction * offset) % order.length) + order.length) %
			order.length;
		const id = order[index];
		if (id !== undefined && open.has(id) && id !== current) return id;
	}
	return undefined;
}

/** The ids of every question waiting for an answer. */
export function openIds(results: readonly Result[]): Set<string> {
	return new Set(results.filter(isOpen).map((result) => result.ruleId));
}
