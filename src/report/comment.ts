import { ruleById } from "../catalogue/index.ts";
import { notEligibleRuleIds } from "../catalogue/verdict-rules.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Result } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import { type Block, joinBlocks } from "./blocks.ts";
import { escapeText } from "./markdown-text.ts";
import { ruleQuestion } from "./questions.ts";
import { everyResult, isProgramResult, titleOf } from "./rule-info.ts";

/** How many things that already work are named; the rest are counted. */
const goodLimit = 8;

/** The title of a result's rule; a rule of a program's pack says whose it is, since the submitter has not met it before. */
function titleText(result: Result, report: Report): string {
	const title = escapeText(titleOf(result));
	return isProgramResult(result) && report.program
		? `${title} (rule of ${escapeText(report.program.name)})`
		: title;
}

/** What was found. For a question a person answered "no" to, the answer, since the summary is the question. */
function foundText(result: Result): string {
	const question = ruleQuestion(result)?.text;
	return result.answer === "no" && question
		? `The answer was "no" to: ${escapeText(question)}`
		: escapeText(result.summary);
}

/** The lines of one thing to change or consider: its title, what was found and how to fix it. */
function itemLines(result: Result, report: Report): string[] {
	return [
		`**${titleText(result, report)}**`,
		`Found: ${foundText(result)}`,
		...(result.fix ? [`How to fix: ${escapeText(result.fix)}`] : []),
	];
}

function numbered(results: readonly Result[], report: Report): string[] {
	return results.flatMap((result, index) => {
		const [first = "", ...rest] = itemLines(result, report);
		const marker = `${index + 1}. `;
		return [
			`${marker}${first}`,
			...rest.map((line) => `${" ".repeat(marker.length)}${line}`),
		];
	});
}

function bulleted(results: readonly Result[], report: Report): string[] {
	return results.flatMap((result) => {
		const [first = "", ...rest] = itemLines(result, report);
		return [`- ${first}`, ...rest.map((line) => `  ${line}`)];
	});
}

/** What already works, in the words of the checks. Form-filling checks are left out: they say nothing about the project. */
function goodBlock(report: Report): Block {
	const good = everyResult(report).filter(
		(result) =>
			result.status === "pass" &&
			ruleById.get(result.ruleId)?.area !== "fields",
	);
	if (good.length === 0) return [];
	const shown = good.slice(0, goodLimit).map((result) => {
		const found = result.answer
			? `${escapeText(titleOf(result))}.`
			: escapeText(result.summary);
		return `- ${found}`;
	});
	const more = good.length - shown.length;
	return [
		"**What is already good**",
		"",
		...shown,
		...(more > 0 ? [`- and ${more} more checks passed`] : []),
	];
}

const isBlocking = (result: Result) =>
	notEligibleRuleIds.includes(result.ruleId);

/** The rules that are not met. For a project that is not eligible, the ones that make it so come first, under their own heading, since fixing the others would not change that. */
function changesBlocks(report: Report): Block[] {
	const failed = everyResult(report).filter(
		(result) => result.status === "fail",
	);
	if (failed.length === 0) return [];
	if (report.verdict !== "not-eligible") {
		return [["**Changes needed**", "", ...numbered(failed, report)]];
	}
	const blocking = failed.filter(isBlocking);
	const others = failed.filter((result) => !isBlocking(result));
	return [
		["**Why this cannot be accepted**", "", ...numbered(blocking, report)],
		...(others.length > 0
			? [["**Other changes needed**", "", ...numbered(others, report)]]
			: []),
	];
}

function suggestionsBlock(report: Report): Block {
	const warnings = everyResult(report).filter(
		(result) => result.status === "warn",
	);
	if (warnings.length === 0) return [];
	return [
		"**Suggestions** (these do not block the project)",
		"",
		...bulleted(warnings, report),
	];
}

/** What a person still has to confirm or look up: open questions, pages that could not be read, and (a guard, never set for the catalogue) a rule with no check. */
function toCheckLines(report: Report): string[] {
	const results = everyResult(report).flatMap((result) => {
		if (result.status !== "review") return [];
		const question = ruleQuestion(result)?.text;
		if (result.review?.kind === "unavailable" && result.review.why) {
			const why = escapeText(whyText(result.review.why));
			return [
				`- **${titleText(result, report)}**: it could not be read, because ${why}. It needs a look by hand.`,
			];
		}
		return [
			`- **${titleText(result, report)}**: ${escapeText(question ?? result.summary)}`,
		];
	});
	const notImplemented = report.open.flatMap((reason) =>
		reason.kind === "not-implemented"
			? [
					`- This version of shipshape cannot check some rules yet: ${reason.ruleIds.join(", ")}.`,
				]
			: [],
	);
	const typeUnknown = report.open.some(
		(reason) => reason.kind === "type-unknown",
	)
		? [
				"- The project's type could not be worked out, so the rules for particular kinds of project have not run. Choose the type and check again.",
			]
		: [];
	return [...results, ...notImplemented, ...typeUnknown];
}

function toCheckBlock(report: Report): Block {
	const lines = toCheckLines(report);
	return lines.length === 0
		? []
		: ["**Still to check** (a person needs to confirm these)", "", ...lines];
}

/**
 * The message for the submitter: what is already good, the numbered changes needed with how to fix
 * each, suggestions that do not block, what a person still has to check, and the line that matches
 * the verdict about resubmitting. Kind and specific; it says nothing about hours or money, because
 * shipshape does not look at them.
 */
export function reviewComment(report: Report): string {
	const text = verdictText[report.verdict];
	const blocks = [
		[
			`Thanks for submitting your project! It was checked against the Hack Club project submission guidelines${report.program ? ` and the rules of ${escapeText(report.program.name)}` : ""}.`,
		],
		[`**Result: ${text.label}.** ${text.summary}`],
		goodBlock(report),
		...changesBlocks(report),
		suggestionsBlock(report),
		toCheckBlock(report),
		[text.next],
		[
			`_Drafted by ${report.tool.name} ${report.tool.version}, an independent checking tool, from the project's public links._`,
		],
	];
	return `${joinBlocks(blocks).join("\n")}\n`;
}
