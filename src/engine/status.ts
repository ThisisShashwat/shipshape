import type { Answer, Outcome, Result, Status } from "../model/outcome.ts";
import type { Level, RuleMeta } from "../model/rule.ts";

type RuleKind = Pick<RuleMeta, "level" | "mode">;

/** How many results have each status. */
export function countStatuses(
	results: readonly Result[],
): Record<Status, number> {
	const counts: Record<Status, number> = {
		pass: 0,
		fail: 0,
		warn: 0,
		review: 0,
		na: 0,
	};
	for (const result of results) counts[result.status] += 1;
	return counts;
}

/** A rule that is not met fails when it is required and only warns when it is recommended. */
function unmet(level: Level): Status {
	return level === "required" ? "fail" : "warn";
}

/** The status a check's outcome gives, before any answer of a person. Borderline evidence is a warning at either level. */
export function statusOf(outcome: Outcome, level: Level): Status {
	switch (outcome.kind) {
		case "met":
			return "pass";
		case "notMet":
			return unmet(level);
		case "borderline":
			return "warn";
		case "needsPerson":
		case "unavailable":
			return "review";
		case "notApplicable":
			return "na";
	}
}

/**
 * Whether a person's answer counts for a rule. Only assisted rules take answers, and data wins over
 * an answer when it has already decided: a `notMet` the check found by itself stays, and so does
 * `notApplicable`.
 */
export function answerCounts(
	outcome: Outcome,
	rule: RuleKind,
	answer: Answer | undefined,
): answer is Answer {
	return (
		rule.mode === "assisted" &&
		answer !== undefined &&
		outcome.kind !== "notMet" &&
		outcome.kind !== "notApplicable"
	);
}

/**
 * The status after the person's answer to an assisted rule: "yes" passes, "no" does not meet the
 * rule, "na" takes it out, and "unsure" leaves it for a person.
 */
export function resolveStatus(
	outcome: Outcome,
	rule: RuleKind,
	answer: Answer | undefined,
): Status {
	if (!answerCounts(outcome, rule, answer)) {
		return statusOf(outcome, rule.level);
	}
	switch (answer) {
		case "yes":
			return "pass";
		case "no":
			return unmet(rule.level);
		case "na":
			return "na";
		case "unsure":
			return "review";
	}
}
