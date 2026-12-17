import { appliesToTypes } from "../catalogue/applies.ts";
import { rules } from "../catalogue/index.ts";
import type { FactKey } from "../model/fact.ts";
import type { Predicate, ProgramPack, ProgramRule } from "../model/program.ts";
import type { ProjectType } from "../model/project-type.ts";

const predicatesOf = (rule: ProgramRule): Predicate[] => [
	rule.predicate,
	...(rule.condition ? [rule.condition.predicate] : []),
	...(rule.candidate ? [rule.candidate.predicate] : []),
];

/** The tests that read what the HTML pages hold. */
const readsPages = ({ kind }: Predicate): boolean =>
	kind === "pagesWithout" || kind === "cssPresent";

/**
 * What a program's rules need beyond what every check gathers: the HTML pages, for a rule about what
 * they hold, when the rule applies to a project of these types. Nothing when no program is chosen.
 */
function programFacts(
	types: readonly ProjectType[],
	program: ProgramPack | undefined,
): FactKey[] {
	const reading = program?.rules.some(
		(rule) =>
			appliesToTypes(rule.appliesTo, types) &&
			predicatesOf(rule).some(readsPages),
	);
	return reading ? ["pages"] : [];
}

/**
 * The facts that the rules which apply to a project of these types ask for, and those the chosen
 * program's rules do. Version 2 rules are not run, so what they need is not planned. Releases and the
 * pull request are decided by `extraReads` instead, because a rule's `needs` for them is wider than
 * when they are really used.
 */
export function neededFacts(
	types: readonly ProjectType[],
	program?: ProgramPack,
): ReadonlySet<FactKey> {
	return new Set([
		...rules
			.filter(
				(rule) =>
					rule.milestone === undefined && appliesToTypes(rule.appliesTo, types),
			)
			.flatMap((rule) => rule.needs),
		...programFacts(types, program),
	]);
}
