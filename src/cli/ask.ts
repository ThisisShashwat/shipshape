import { whyText } from "../catalogue/why-text.ts";
import type { Answers } from "../engine/run.ts";
import type { Answer, Result } from "../model/outcome.ts";
import { plainText } from "../report/plain-text.ts";
import { answerChoices, isOpen, questionOf } from "../report/questions.ts";
import { levelOf, titleOf } from "../report/rule-info.ts";
import type { Style } from "../report/style.ts";
import { evidenceText } from "../report/text.ts";
import type { Io } from "./io.ts";

/** What a person can type for a question: an answer, "skip" (leave it open and go on) or "stop" (leave the rest open). */
type Reply = Answer | "skip" | "stop";

const prompt =
	"Answer: (y)es  (n)o  (u) not sure  (a) does not apply  (s)kip  (q)uit asking: ";
const again = "Please type y, n, u, a, s or q: ";

/** The reply a line of typing means, or nothing when it means none: the key of an answer or its word, in any case. */
export function parseReply(line: string): Reply | undefined {
	const word = line.trim().toLowerCase();
	if (word === "s" || word === "skip") return "skip";
	if (word === "q" || word === "quit" || word === "stop") return "stop";
	return answerChoices.find(
		(choice) => choice.key === word || choice.answer === word,
	)?.answer;
}

const indent = (lines: readonly string[]) => lines.map((line) => `  ${line}`);

/**
 * One question as the terminal shows it: the rule, what shipshape found, the evidence and the
 * question itself. What it found is left out when the summary is itself the question (the facts are
 * in the evidence). A page that could not be read says so, since the person can open it.
 */
export function questionLines(
	result: Result,
	position: number,
	total: number,
	style: Style,
): string[] {
	const question = questionOf(result);
	const level = levelOf(result);
	const unreadable =
		result.review?.kind === "unavailable" ? result.review.why : undefined;
	return [
		`${style(["dim"], `${position} of ${total}`)}  ${style(["bold"], result.ruleId)}  ${plainText(titleOf(result))}${level ? style(["dim"], ` (${level})`) : ""}`,
		...indent([
			...(result.summary.trimEnd().endsWith("?")
				? []
				: [`Found: ${plainText(result.summary)}`]),
			...(unreadable
				? [
						`shipshape could not read this (${plainText(whyText(unreadable))}): open the link yourself and answer from what you see.`,
					]
				: []),
			...(result.evidence.length > 0
				? [
						"Evidence:",
						...indent(result.evidence.map((item) => `- ${evidenceText(item)}`)),
					]
				: []),
			...(question?.hint ? [`Note: ${plainText(question.hint)}`] : []),
			...(question ? [style(["bold"], `Question: ${question.text}`)] : []),
		]),
	];
}

/** One reply, asking again while the line means nothing. Nothing when the input has ended. */
async function replyTo(io: Io): Promise<Reply | undefined> {
	for (
		let line = await io.ask(prompt);
		line !== undefined;
		line = await io.ask(again)
	) {
		const reply = parseReply(line);
		if (reply !== undefined) return reply;
	}
	return undefined;
}

/**
 * Ask the person every open question of `results`, one after another, on standard error (standard
 * output is the report, which may be redirected to a file). Returns the answers given. A skipped
 * question stays open; quitting, or the end of the input, leaves the rest open.
 */
export async function askQuestions(
	results: readonly Result[],
	io: Io,
	style: Style,
): Promise<Answers> {
	const open = results.filter(isOpen);
	if (open.length === 0) {
		io.err("No question is waiting for an answer.\n");
		return {};
	}
	io.err(
		`${open.length} ${open.length === 1 ? "question waits" : "questions wait"} for an answer. Open the links in the evidence and look before you answer.\n\n`,
	);
	const given: Record<string, Answer> = {};
	for (const [index, result] of open.entries()) {
		io.err(
			`${questionLines(result, index + 1, open.length, style).join("\n")}\n`,
		);
		const reply = await replyTo(io);
		io.err("\n");
		if (reply === undefined || reply === "stop") break;
		if (reply !== "skip") given[result.ruleId] = reply;
	}
	const answered = Object.keys(given).length;
	io.err(
		`${answered} answered, ${open.length - answered} still waiting for an answer.\n\n`,
	);
	return given;
}
