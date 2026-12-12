import { ruleById } from "../catalogue/index.ts";
import { notEligibleRuleIds } from "../catalogue/verdict-rules.ts";
import type { Result, Verdict } from "../model/outcome.ts";
import type { OpenReason } from "../model/report.ts";

export type VerdictInput = {
	results: readonly Result[];
	/** Version 1 rules that have no check yet. */
	notImplemented: readonly string[];
	/** The project's type is known (detected or chosen). Without it the rules for particular types cannot run. */
	typeKnown: boolean;
};

export type VerdictOutcome = {
	verdict: Verdict;
	/** Why the verdict is `undecided`. Empty for every other verdict. */
	open: OpenReason[];
};

const idsOf = (results: readonly Result[]) => results.map((r) => r.ruleId);

/** Results still waiting for a person or for a better environment, on rules that are required. */
function openRequired(
	results: readonly Result[],
	kind: "question" | "unavailable",
): Result[] {
	return results.filter(
		(result) =>
			result.status === "review" &&
			result.review?.kind === kind &&
			ruleById.get(result.ruleId)?.level === "required",
	);
}

function openReasons(input: VerdictInput): OpenReason[] {
	const questions = openRequired(input.results, "question");
	const unavailable = openRequired(input.results, "unavailable");
	return [
		...(questions.length > 0
			? [{ kind: "question" as const, ruleIds: idsOf(questions) }]
			: []),
		...(unavailable.length > 0
			? [{ kind: "unavailable" as const, ruleIds: idsOf(unavailable) }]
			: []),
		...(input.notImplemented.length > 0
			? [
					{
						kind: "not-implemented" as const,
						ruleIds: [...input.notImplemented],
					},
				]
			: []),
		...(input.typeKnown ? [] : [{ kind: "type-unknown" as const }]),
	];
}

/**
 * The overall verdict, in the order of precedence of section 15 of docs/ship-requirements.md: not
 * eligible, then needs changes, then undecided, then ready. Only a failure blocks `ready`: a warning
 * is a suggestion, whatever the rule's level. A `review` blocks it only on a required rule, and so
 * does a rule with no check yet or a project whose type is not known, because then a required rule
 * has not been looked at. Nothing is ever `ready` on a guess.
 */
export function decideVerdict(input: VerdictInput): VerdictOutcome {
	const failed = input.results.filter((result) => result.status === "fail");
	if (failed.some((result) => notEligibleRuleIds.includes(result.ruleId))) {
		return { verdict: "not-eligible", open: [] };
	}
	if (failed.length > 0) return { verdict: "needs-changes", open: [] };
	const open = openReasons(input);
	return open.length > 0
		? { verdict: "undecided", open }
		: { verdict: "ready", open: [] };
}
