import { appliesToTypes } from "../catalogue/applies.ts";
import type { Facts } from "../model/facts.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import type { Result } from "../model/outcome.ts";
import type { ProgramPack, ProgramRule } from "../model/program.ts";
import type { ProgramReport, ProgramResult } from "../model/report.ts";
import { notApplicableResult, questionResult, toResult } from "./result.ts";
import type { Answers } from "./run.ts";
import { countStatuses } from "./status.ts";

/**
 * The code that finds what a program's predicates look for is a file of its own, fetched when a
 * check names a program (`checkSubmission` does it, and so does the web app when it loads a pack):
 * most checks name none. A report with a program is built only after it is loaded.
 */
const evaluator = onceLoaded(() => import("../checks/program.ts"));
export const loadProgramEvaluator = evaluator.load;

function loadedCode() {
	const loaded = evaluator.loaded();
	if (loaded === undefined) {
		throw new Error(
			"The code of the program rules has not been loaded: call loadProgramEvaluator first",
		);
	}
	return loaded;
}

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
 * for a kind of project this one is not (its condition), otherwise what it finds (its predicate, or
 * the question its candidate or a README in another language raises). A pack rule is decided by
 * data, so a person's answer is taken only for such a question, as for an assisted rule; an open
 * question keeps the rule's fix, which says what the page asks for.
 */
function runRule(rule: ProgramRule, facts: Facts, answers: Answers): Result {
	if (!appliesToTypes(rule.appliesTo, facts.types.chosen)) {
		return notApplicableResult(rule, facts.types.chosen);
	}
	const code = loadedCode();
	if (
		rule.condition &&
		code.evaluate(rule.condition.predicate, facts).kind !== "met"
	) {
		return conditionNotMet(rule, rule.condition.describes);
	}
	const { outcome, asks } = code.decide(rule, facts);
	return asks === undefined
		? toResult({ ...rule, mode: "automated" }, outcome, undefined)
		: questionResult(rule, outcome, asks, answers[rule.id]);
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

/** Every rule of a program's pack on the facts of a project (and the person's answers to the questions it raised), grouped under the program's name. */
export function runProgram(
	pack: ProgramPack,
	facts: Facts,
	answers: Answers = {},
): ProgramReport {
	const results = pack.rules.map((rule) =>
		describedResult(rule, runRule(rule, facts, answers)),
	);
	return {
		id: pack.id,
		name: pack.name,
		page: pack.page,
		readOn: pack.readOn,
		...(pack.status === undefined || pack.statusObserved === undefined
			? {}
			: {
					status: pack.status,
					statusObserved: pack.statusObserved,
					...(pack.endDate === undefined ? {} : { endDate: pack.endDate }),
				}),
		results,
		counts: countStatuses(results),
	};
}
