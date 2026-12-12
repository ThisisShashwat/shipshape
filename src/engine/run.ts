import { appliesToTypes } from "../catalogue/applies.ts";
import { rules } from "../catalogue/index.ts";
import type { Check } from "../checks/context.ts";
import { checks } from "../checks/registry.ts";
import type { Facts } from "../model/facts.ts";
import type { Answer, Result } from "../model/outcome.ts";
import type { RuleMeta } from "../model/rule.ts";
import { hybridAside } from "./hybrid.ts";
import { notApplicableResult, toResult } from "./result.ts";

/** The answers of a person to assisted questions, by rule id. */
export type Answers = Readonly<Record<string, Answer>>;

export type RunOutput = {
	/** One result for each version 1 rule that a check decides, in catalogue order. */
	results: Result[];
	/** Version 1 rules the engine has no check for yet. The verdict stays open while this is not empty. */
	notImplemented: string[];
};

/** Where the rules and their checks come from. The engine uses the catalogue and the registry; tests bring their own. */
export type RuleSet = {
	rules: readonly RuleMeta[];
	checks: ReadonlyMap<string, Check>;
};

/** The rules a check decides: not the verdict and report rules (the engine and the writers do those), not version 2. */
function decidedByChecks(rule: RuleMeta): boolean {
	return rule.implementedBy === undefined && rule.milestone === undefined;
}

/**
 * Apply every rule of a rule set to the facts: a rule written for other kinds of project is `na`,
 * the rest run their check, and the answers of the person settle the assisted ones. A rule with no
 * check yet has no result and is listed in `notImplemented`, so nothing is silently skipped.
 */
export function runRules(
	set: RuleSet,
	facts: Facts,
	answers: Answers,
	now: Date,
): RunOutput {
	const types = facts.types.chosen;
	const results: Result[] = [];
	const notImplemented: string[] = [];
	for (const rule of set.rules.filter(decidedByChecks)) {
		const check = set.checks.get(rule.id);
		if (!check) notImplemented.push(rule.id);
		if (!appliesToTypes(rule.appliesTo, types)) {
			results.push(notApplicableResult(rule, types));
		} else if (check) {
			const outcome = hybridAside(rule, facts) ?? check({ facts, now });
			results.push(toResult(rule, outcome, answers[rule.id]));
		}
	}
	return { results, notImplemented };
}

/** `runRules` on the catalogue and the registry of checks. */
export function run(
	facts: Facts,
	answers: Answers = {},
	now: Date = new Date(),
): RunOutput {
	return runRules({ rules, checks }, facts, answers, now);
}
