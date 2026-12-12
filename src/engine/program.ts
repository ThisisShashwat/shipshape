import { appliesToTypes } from "../catalogue/applies.ts";
import { evaluate } from "../checks/program.ts";
import type { Facts } from "../model/facts.ts";
import type { Result } from "../model/outcome.ts";
import type { ProgramPack, ProgramRule } from "../model/program.ts";
import type { ProgramReport, ProgramResult } from "../model/report.ts";
import { notApplicableResult, toResult } from "./result.ts";
import { countStatuses } from "./status.ts";

/** The result of a rule whose condition does not hold: the rule is for another kind of project. */
function conditionNotMet(rule: ProgramRule, condition: string): Result {
	return {
		ruleId: rule.id,
		status: "na",
		summary: `This rule is for projects that have ${condition}, and this one does not.`,
		evidence: [{ label: "Found", value: `No ${condition}.` }],
	};
}

/**
 * One rule of a pack on the facts: not applicable when it is written for other types of project, or
 * for a kind of project this one is not (its condition), otherwise what its predicate finds. A pack
 * rule is always decided by data, so it never waits for an answer.
 */
function runRule(rule: ProgramRule, facts: Facts): Result {
	if (!appliesToTypes(rule.appliesTo, facts.types.chosen)) {
		return notApplicableResult(rule, facts.types.chosen);
	}
	if (
		rule.condition &&
		evaluate(rule.condition.predicate, facts).kind !== "met"
	) {
		return conditionNotMet(rule, rule.condition.describes);
	}
	return toResult(
		{ ...rule, mode: "automated" },
		evaluate(rule.predicate, facts),
		undefined,
	);
}

function describedResult(rule: ProgramRule, result: Result): ProgramResult {
	return {
		...result,
		title: rule.title,
		level: rule.level,
		says: rule.says,
		...(rule.page === undefined ? {} : { page: rule.page }),
	};
}

/** Every rule of a program's pack on the facts of a project, grouped under the program's name. */
export function runProgram(pack: ProgramPack, facts: Facts): ProgramReport {
	const results = pack.rules.map((rule) =>
		describedResult(rule, runRule(rule, facts)),
	);
	return {
		id: pack.id,
		name: pack.name,
		page: pack.page,
		readOn: pack.readOn,
		results,
		counts: countStatuses(results),
	};
}
