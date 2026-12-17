import { programStatusNote } from "../catalogue/describe.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import { utcTime, whyText } from "../catalogue/why-text.ts";
import type { Evidence, Result } from "../model/outcome.ts";
import type { OpenReason, ProgramReport, Report } from "../model/report.ts";
import { oneLine, plainText } from "./plain-text.ts";
import { ruleQuestion } from "./questions.ts";
import { isProgramResult, levelOf, titleOf } from "./rule-info.ts";
import { byAttention, tally, tallyLine } from "./status-label.ts";
import { type Look, plain, type Style, verdictLooks } from "./style.ts";
import { isUncertainGuess } from "./type-guess.ts";

const valueLimit = 200;
const summaryLimit = 110;
const labelWidth = 13;

const indent = (lines: readonly string[], by: number) =>
	lines.map((line) => `${" ".repeat(by)}${line}`);

const idList = (ids: readonly string[]) => ids.join(", ");

function fieldLine(label: string, value: string | undefined): string {
	const shown = value?.trim() ? oneLine(value, valueLimit) : "not given";
	return `${label.padEnd(labelWidth)}${shown}`;
}

function typesText(types: Report["types"]): string {
	if (types.chosen.length === 0) return "not known (choose one with --type)";
	const how = types.overridden
		? "chosen"
		: `detected, ${types.confidence} confidence`;
	const hint = isUncertainGuess(types)
		? "; if it is wrong, set it with --type"
		: "";
	return `${types.chosen.join(", ")} (${how}${hint})`;
}

function aboutLines(report: Report): string[] {
	const { submission, rateLimit } = report;
	return [
		fieldLine("Code URL", submission.codeUrl),
		fieldLine("Playable URL", submission.playableUrl),
		fieldLine("Screenshot", submission.screenshotUrl),
		fieldLine("Description", submission.description),
		fieldLine("Project type", typesText(report.types)),
		...(rateLimit
			? [
					fieldLine(
						`${rateLimit.service ?? "GitHub"} limit`,
						`${rateLimit.remaining} of ${rateLimit.limit} requests left, resets ${utcTime(rateLimit.resetAt)}`,
					),
				]
			: []),
	];
}

function verdictLines(report: Report, style: Style): string[] {
	const text = verdictText[report.verdict];
	return [
		style(verdictLooks[report.verdict], `Verdict: ${text.label}`),
		`${text.summary} ${text.next}`,
		tallyLine(tally(report.results)),
	];
}

function openReasonText(reason: OpenReason): string {
	switch (reason.kind) {
		case "question":
			return `Required rules wait for an answer: ${idList(reason.ruleIds)}.`;
		case "unavailable":
			return `Required rules could not be read here: ${idList(reason.ruleIds)}.`;
		case "not-implemented":
			return `Rules with no check yet: ${idList(reason.ruleIds)}.`;
		case "type-unknown":
			return "The project's type is not known, so the rules for particular kinds of project have not run. Choose it with --type and check again.";
	}
}

/** One piece of evidence as a line: the label, the first line of the value (with how many more there are) and the address when the value does not hold it. */
export function evidenceText(item: Evidence): string {
	const lines = item.value.split(/\r?\n/).filter((line) => line.trim() !== "");
	const first = oneLine(lines[0] ?? "", valueLimit) || "(empty)";
	const more = lines.length > 1 ? ` (and ${lines.length - 1} more lines)` : "";
	const address =
		item.url && !item.value.includes(item.url) ? ` ${plainText(item.url)}` : "";
	return `${oneLine(item.label, valueLimit)}: ${first}${more}${address}`;
}

function levelWord(result: Result): string {
	const level = levelOf(result);
	return level ? ` (${level})` : "";
}

/** What a program's page says about a rule of its pack, as a line under the result. */
function saysLines(result: Result): string[] {
	return isProgramResult(result)
		? [`The page says: ${plainText(result.says)}`]
		: [];
}

/** A result that needs attention, in full: what was found, the question or the reason it could not be read, the evidence and the fix. */
function attentionLines(result: Result, style: Style): string[] {
	const question = ruleQuestion(result)?.text;
	const asks = result.review?.kind === "question" && question !== undefined;
	return [
		`${style(["bold"], result.ruleId)}  ${plainText(titleOf(result))}${style(["dim"], levelWord(result))}`,
		...indent(
			[
				`Found: ${plainText(result.summary)}`,
				...saysLines(result),
				...(result.review?.kind === "unavailable" && result.review.why
					? [`Could not be read: ${whyText(result.review.why)}.`]
					: []),
				...(asks && !result.summary.trimEnd().endsWith("?")
					? [`Question: ${plainText(question)}`]
					: []),
				"Evidence:",
				...indent(
					result.evidence.map((item) => `- ${evidenceText(item)}`),
					2,
				),
				...(result.fix ? [`Fix: ${plainText(result.fix)}`] : []),
			],
			2,
		),
	];
}

function passLine(result: Result, style: Style): string {
	const title = titleOf(result);
	const found = result.answer
		? `${plainText(title)} (answered ${result.answer})`
		: oneLine(result.summary, summaryLimit);
	return `${style(["bold"], result.ruleId)}  ${found}`;
}

type Group = {
	heading: string;
	looks: Look[];
	results: Result[];
	lines: (result: Result, style: Style) => string[];
};

function groups(results: readonly Result[]): Group[] {
	const ordered = byAttention(results);
	const status = (match: (result: Result) => boolean) => ordered.filter(match);
	const unavailable = (r: Result) =>
		r.status === "review" && r.review?.kind === "unavailable";
	return [
		{
			heading: "Failed",
			looks: ["bold", "red"],
			results: status((r) => r.status === "fail"),
			lines: attentionLines,
		},
		{
			heading: "Warnings",
			looks: ["bold", "yellow"],
			results: status((r) => r.status === "warn"),
			lines: attentionLines,
		},
		{
			heading: "Needs a person",
			looks: ["bold", "cyan"],
			results: status((r) => r.status === "review" && !unavailable(r)),
			lines: attentionLines,
		},
		{
			heading: "Could not be read",
			looks: ["bold", "cyan"],
			results: status(unavailable),
			lines: attentionLines,
		},
		{
			heading: "Passed",
			looks: ["bold", "green"],
			results: status((r) => r.status === "pass"),
			lines: (result, s) => [passLine(result, s)],
		},
	];
}

function groupLines(group: Group, style: Style): string[] {
	if (group.results.length === 0) return [];
	return [
		style(group.looks, `${group.heading} (${group.results.length})`),
		...group.results.flatMap((result) => indent(group.lines(result, style), 2)),
	];
}

/** Blocks of lines with a blank line between them; a block with no lines is left out. */
function joined(blocks: readonly string[][]): string[] {
	return blocks
		.filter((block) => block.length > 0)
		.flatMap((block, index) => (index === 0 ? block : ["", ...block]));
}

/** The rules of a program's pack: where they come from, how they came out, then the results grouped as the universal ones are. */
function programBlocks(
	program: ProgramReport,
	checkedAt: string,
	style: Style,
): string[][] {
	const counts = tally(program.results);
	const note = programStatusNote(program, checkedAt);
	return [
		[
			style(["bold"], `Rules of ${plainText(program.name)}`),
			...indent(
				[
					`They come from ${program.page}, read ${program.readOn}, and are checked on top of the rules above.`,
					...(note === undefined ? [] : [plainText(note)]),
					tallyLine(counts),
				],
				2,
			),
		],
		...groups(program.results).map((group) => groupLines(group, style)),
	];
}

/**
 * The report for a terminal: what was checked, the verdict and what it means, then the results
 * grouped by what they need (failures, warnings, questions, pages that could not be read, passes),
 * each with its evidence and fix, and a count of the rules that did not apply. When the project was
 * checked against a program, its rules follow in a part of their own under the program's name.
 * Every status is a heading in words; `style` only adds colour. Text from the submission is made
 * safe for a terminal.
 */
export function toText(report: Report, style: Style = plain): string {
	const notApplicable = tally(report.results).notApplicable;
	const blocks = [
		[
			`${style(["bold"], report.tool.name)} ${report.tool.version}, checked ${utcTime(report.generatedAt)}`,
		],
		aboutLines(report),
		verdictLines(report, style),
		report.open.length > 0
			? [
					style(["bold"], "Why this is not decided yet"),
					...indent(report.open.map(openReasonText), 2),
				]
			: [],
		...groups(report.results).map((group) => groupLines(group, style)),
		notApplicable > 0
			? [
					`${notApplicable} rules are written for other kinds of project and were not applied (--json lists them).`,
				]
			: [],
		...(report.program
			? programBlocks(report.program, report.generatedAt, style)
			: []),
	];
	return `${joined(blocks).join("\n")}\n`;
}
