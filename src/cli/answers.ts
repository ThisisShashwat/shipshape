import { ruleById } from "../catalogue/index.ts";
import { programs } from "../catalogue/programs/index.ts";
import type { Answers } from "../engine/run.ts";
import type { Answer } from "../model/outcome.ts";
import { mayAsk, type ProgramPack } from "../model/program.ts";

const validAnswers: readonly string[] = ["yes", "no", "unsure", "na"];

export type ParsedAnswers = { answers: Answers } | { message: string };

/**
 * The ids of the rules of a program's pack that may raise a question (`mayAsk`): those of every pack
 * shipshape has, so that one answers file serves a check with a program and one without (an answer
 * for a pack that is not chosen is kept and not used), and those of the person's own pack.
 */
function packQuestionIds(own: ProgramPack | undefined): Set<string> {
	return new Set(
		[...programs, ...(own ? [own] : [])].flatMap((pack) =>
			pack.rules.filter(mayAsk).map((rule) => rule.id),
		),
	);
}

/**
 * The answers a person wrote down for the questions: a JSON object that maps a rule id to `yes`,
 * `no`, `unsure` or `na`. A rule id that is not an assisted rule (or an automated one that reads
 * English words, or a rule of a pack that raises a question), or any other answer, is a mistake that
 * is named, never skipped: a typo must not leave a question open without a word.
 */
export function parseAnswers(text: string, own?: ProgramPack): ParsedAnswers {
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
	const packQuestions = packQuestionIds(own);
	for (const [id, answer] of Object.entries(value)) {
		const rule = ruleById.get(id);
		if (
			rule?.mode !== "assisted" &&
			!rule?.readsEnglish &&
			!packQuestions.has(id)
		) {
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
