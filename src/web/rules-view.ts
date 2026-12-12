import { areaTitles } from "../catalogue/describe.ts";
import type { RuleMeta } from "../model/rule.ts";

/** Which rules the Rules page lists: all of them, those the first version checks, or those left for later. */
export type RuleScope = "all" | "version-1" | "later";

export const ruleScopes: readonly { id: RuleScope; label: string }[] = [
	{ id: "all", label: "Every rule" },
	{ id: "version-1", label: "Rules checked in version 1" },
	{ id: "later", label: "Rules for later versions" },
];

const inScope = (rule: RuleMeta, scope: RuleScope): boolean =>
	scope === "all" ||
	(scope === "later"
		? rule.milestone !== undefined
		: rule.milestone === undefined);

/** What a search looks in: the id, the title, the area, the fix advice and the question. */
function haystack(rule: RuleMeta): string {
	return [
		rule.id,
		rule.title,
		areaTitles[rule.area],
		rule.fix,
		rule.question?.text ?? "",
	]
		.join(" ")
		.toLowerCase();
}

/**
 * The rules in a scope that match a search. Every word of the search must appear somewhere in the
 * rule (case ignored), so "readme setup" finds `README-SETUP` and a search of nothing finds them all.
 */
export function searchRules(
	rules: readonly RuleMeta[],
	query: string,
	scope: RuleScope,
): RuleMeta[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	return rules.filter(
		(rule) =>
			inScope(rule, scope) &&
			words.every((word) => haystack(rule).includes(word)),
	);
}
