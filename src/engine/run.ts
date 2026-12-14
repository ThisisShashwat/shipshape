import { appliesToTypes } from "../catalogue/applies.ts";
import { rules } from "../catalogue/index.ts";
import type { Check } from "../checks/context.ts";
import { languageQuestion } from "../checks/readme-language.ts";
import { loadedChecks } from "../checks/registry.ts";
import type { Facts } from "../model/facts.ts";
import type { Answer, Result } from "../model/outcome.ts";
import type { RuleMeta } from "../model/rule.ts";
import { hybridAside } from "./hybrid.ts";
import { notApplicableResult, questionResult, toResult } from "./result.ts";

/** The answers of a person to assisted questions, by rule id. */
export type Answers = Readonly<Record<string, Answer>>;

export type RunOutput = {
	/** One result for each version 1 rule that a check decides, in catalogue order. */
	results: Result[];
	/**
	 * Rules that apply to the project and that the engine has no check for yet. The verdict stays open
	 * while this is not empty. A rule that does not apply needs no check to be left out, and the
	 * registry test is what keeps every rule of version 1 covered.
	 */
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
 * the rest run their check, and the answers of the person settle the assisted ones (and an
 * automated rule that looks for English words in a README that is not in English: it asks). A rule that
 * applies and has no check yet has no result and is listed in `notImplemented`, so nothing is
 * silently skipped.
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
		if (!appliesToTypes(rule.appliesTo, types)) {
			results.push(notApplicableResult(rule, types));
		} else if (check) {
			const outcome = hybridAside(rule, facts) ?? check({ facts, now });
			const asked =
				rule.mode === "automated"
					? languageQuestion(rule.title, outcome)
					: undefined;
			results.push(
				asked
					? questionResult(rule, asked.outcome, asked.asks, answers[rule.id])
					: toResult(rule, outcome, answers[rule.id]),
			);
		} else {
			notImplemented.push(rule.id);
		}
	}
	return { results, notImplemented };
}

/**
 * `runRules` on the catalogue and the checks of the registry. The checks the project's types need
 * must have been loaded (`checkSubmission` does it before it builds a report).
 */
export function run(
	facts: Facts,
	answers: Answers = {},
	now: Date = new Date(),
): RunOutput {
	const checks = loadedChecks(facts.types.chosen);
	return runRules({ rules, checks }, facts, answers, now);
}
