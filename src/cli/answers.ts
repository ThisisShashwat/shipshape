import { ruleById } from "../catalogue/index.ts";
import type { Answers } from "../engine/run.ts";
import type { Answer } from "../model/outcome.ts";

const validAnswers: readonly string[] = ["yes", "no", "unsure", "na"];

export type ParsedAnswers = { answers: Answers } | { message: string };

/**
 * The answers a person wrote down for the assisted questions: a JSON object that maps a rule id to
 * `yes`, `no`, `unsure` or `na`. A rule id that is not an assisted rule, or any other answer, is a
 * mistake that is named, never skipped: a typo must not leave a question open without a word.
 */
export function parseAnswers(text: string): ParsedAnswers {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return { message: "the answers file is not valid JSON." };
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return {
			message:
				'the answers file must be a JSON object that maps rule ids to answers, such as { "CODE-FULL": "yes" }.',
		};
	}
	const problems: string[] = [];
	const answers: Record<string, Answer> = {};
	for (const [id, answer] of Object.entries(value)) {
		if (ruleById.get(id)?.mode !== "assisted") {
			problems.push(`'${id}' is not the id of a rule that takes an answer.`);
		} else if (typeof answer !== "string" || !validAnswers.includes(answer)) {
			problems.push(
				`the answer for ${id} must be yes, no, unsure or na, and is ${JSON.stringify(answer)}.`,
			);
		} else {
			answers[id] = answer as Answer;
		}
	}
	return problems.length > 0
		? { message: `the answers file has a mistake:\n  ${problems.join("\n  ")}` }
		: { answers };
}
