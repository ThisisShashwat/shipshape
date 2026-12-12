import { appliesToTypes } from "../catalogue/applies.ts";
import { rules } from "../catalogue/index.ts";
import type { FactKey } from "../model/fact.ts";
import type { ProjectType } from "../model/project-type.ts";

/**
 * The facts that the rules which apply to a project of these types ask for. Version 2 rules are
 * not run, so what they need is not planned. Releases and the pull request are decided by
 * `extraReads` instead, because a rule's `needs` for them is wider than when they are really used.
 */
export function neededFacts(
	types: readonly ProjectType[],
): ReadonlySet<FactKey> {
	return new Set(
		rules
			.filter(
				(rule) =>
					rule.milestone === undefined && appliesToTypes(rule.appliesTo, types),
			)
			.flatMap((rule) => rule.needs),
	);
}
