import type { Answer, Evidence, Outcome, Result } from "../model/outcome.ts";
import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { AppliesTo, RuleMeta } from "../model/rule.ts";
import { answerCounts, resolveStatus } from "./status.ts";

/** Who a rule is written for, in words. A long list is said by what it leaves out. */
function audience(appliesTo: AppliesTo): string {
	if (appliesTo === "all") return "every project";
	if (appliesTo === "software") return "software projects, not hardware";
	if (appliesTo.length > projectTypes.length / 2) {
		const left = projectTypes.filter((type) => !appliesTo.includes(type));
		return `projects of every type except ${left.join(" and ")}`;
	}
	return `projects of type ${appliesTo.join(", ")}`;
}

function describeTypes(types: readonly ProjectType[]): string {
	return types.length > 0 ? types.join(", ") : "not known yet";
}

/** The result for a rule that is written for other kinds of project than this one. */
export function notApplicableResult(
	rule: Pick<RuleMeta, "id" | "appliesTo">,
	types: readonly ProjectType[],
): Result {
	return {
		ruleId: rule.id,
		status: "na",
		summary: `This rule is for ${audience(rule.appliesTo)}.`,
		evidence: [{ label: "Project type", value: describeTypes(types) }],
	};
}

/** A result never has empty evidence: if a check gave none, the summary stands in for it. */
function evidenceOf(outcome: Outcome): Evidence[] {
	if (outcome.kind === "notApplicable" || outcome.evidence.length === 0) {
		return [{ label: "Found", value: outcome.summary }];
	}
	return outcome.evidence;
}

function reviewOf(outcome: Outcome): Result["review"] {
	if (outcome.kind === "unavailable") {
		return { kind: "unavailable", why: outcome.why };
	}
	return { kind: "question" };
}

/** What a check found, as the result of its rule: the status by the rule's level and the person's answer, the evidence, the fix. */
export function toResult(
	rule: Pick<RuleMeta, "id" | "level" | "mode" | "fix">,
	outcome: Outcome,
	answer: Answer | undefined,
): Result {
	const status = resolveStatus(outcome, rule, answer);
	const given = answerCounts(outcome, rule, answer) ? answer : undefined;
	const evidence = evidenceOf(outcome);
	return {
		ruleId: rule.id,
		status,
		summary: outcome.summary,
		evidence: given
			? [...evidence, { label: "Answer", value: given }]
			: evidence,
		...(status === "fail" || status === "warn" ? { fix: rule.fix } : {}),
		...(status === "review" ? { review: reviewOf(outcome) } : {}),
		...(given ? { answer: given } : {}),
	};
}

/**
 * `toResult` for a rule that raised a question the catalogue does not hold (`asks`: a program
 * rule's candidate, or a README in another language that a rule's English words cannot judge): the
 * person's answer settles it as an assisted rule's, and while it stays open the rule's fix is kept,
 * since it says what to add.
 */
export function questionResult(
	rule: Pick<RuleMeta, "id" | "level" | "fix">,
	outcome: Outcome,
	asks: string,
	answer: Answer | undefined,
): Result {
	const result = toResult({ ...rule, mode: "assisted" }, outcome, answer);
	return {
		...result,
		asks,
		...(result.status === "review" ? { fix: rule.fix } : {}),
	};
}
