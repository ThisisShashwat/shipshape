import { areaTitles, programStatusNote } from "../catalogue/describe.ts";
import { ruleById } from "../catalogue/index.ts";
import { type CitedPage, citedPages } from "../catalogue/sources.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import { utcTime, whyText } from "../catalogue/why-text.ts";
import type { Result } from "../model/outcome.ts";
import type { OpenReason, ProgramReport, Report } from "../model/report.ts";
import { type Area, areas, type RuleMeta } from "../model/rule.ts";
import { type Block, joinBlocks } from "./blocks.ts";
import { evidenceLines } from "./evidence.ts";
import { escapeText, link } from "./markdown-text.ts";
import { oneLine } from "./plain-text.ts";
import { ruleQuestion } from "./questions.ts";
import { isProgramResult, levelOf, titleOf } from "./rule-info.ts";
import { byAttention, statusLabel, tally, tallyLine } from "./status-label.ts";
import { isUncertainGuess } from "./type-guess.ts";

const descriptionLimit = 300;

const codeIds = (ids: readonly string[]) =>
	ids.map((id) => `\`${id}\``).join(", ");

const plural = (count: number, one: string, many: string) =>
	count === 1 ? one : many;

function fieldLine(label: string, value: string | undefined): string {
	const text = value?.trim();
	const shown = text
		? escapeText(oneLine(text, descriptionLimit))
		: "not given";
	return `- ${label}: ${shown}`;
}

function typesLine(types: Report["types"]): string {
	if (types.chosen.length === 0) {
		return "- Project type: not known (choose one, and the rules for that kind of project run)";
	}
	const how = types.overridden
		? "chosen by the person"
		: `detected, ${types.confidence} confidence`;
	const hint = isUncertainGuess(types)
		? "; if it is wrong, choose the type yourself and check again"
		: "";
	return `- Project type: ${types.chosen.join(", ")} (${how}${hint})`;
}

function rateLimitLine(rateLimit: NonNullable<Report["rateLimit"]>): string {
	return `- ${rateLimit.service ?? "GitHub"} requests left: ${rateLimit.remaining} of ${rateLimit.limit}, the limit resets at ${utcTime(rateLimit.resetAt)}`;
}

function aboutBlock(report: Report): Block {
	const { submission } = report;
	return [
		fieldLine("Code URL", submission.codeUrl),
		fieldLine("Playable URL", submission.playableUrl),
		fieldLine("Screenshot", submission.screenshotUrl),
		fieldLine("Description", submission.description),
		typesLine(report.types),
		`- Checked: ${utcTime(report.generatedAt)}, with ${report.tool.name} ${report.tool.version}`,
		...(report.rateLimit ? [rateLimitLine(report.rateLimit)] : []),
	];
}

function verdictBlock(report: Report): Block {
	const text = verdictText[report.verdict];
	return [
		`**Verdict: ${text.label}.** ${text.summary} ${text.next}`,
		"",
		tallyLine(tally(report.results)),
	];
}

function openReasonLine(reason: OpenReason): string {
	switch (reason.kind) {
		case "question":
			return `- ${plural(reason.ruleIds.length, "A required rule waits", "Required rules wait")} for an answer: ${codeIds(reason.ruleIds)}.`;
		case "unavailable":
			return `- ${plural(reason.ruleIds.length, "A required rule", "Required rules")} could not be read here: ${codeIds(reason.ruleIds)}.`;
		case "not-implemented":
			return `- ${plural(reason.ruleIds.length, "A rule has", "Rules have")} no check yet: ${codeIds(reason.ruleIds)}.`;
		case "type-unknown":
			return "- The project's type is not known, so the rules for particular kinds of project have not run. Choose the type and check again.";
	}
}

/** Why a verdict is `undecided`: a list of what is still open. Empty for every other verdict. */
function openBlock(report: Report): Block {
	if (report.open.length === 0) return [];
	return [
		"## Why this is not decided yet",
		"",
		...report.open.map(openReasonLine),
	];
}

function pageText(page: CitedPage): string {
	const name = link(page.title, page.url);
	return page.section ? `${name}, ${escapeText(page.section)}` : name;
}

function sourceLine(rule: RuleMeta): string[] {
	const pages = citedPages(rule);
	return pages.length === 0
		? []
		: [`Source: ${pages.map(pageText).join("; ")}`];
}

/**
 * What the check found, one paragraph each: the summary, why it could not be read, and, when it
 * waits for a person, the question (unless the summary already ends with it) and the hint.
 */
function foundBlocks(result: Result): Block[] {
	const known = levelOf(result);
	const level = known === "required" ? "Required rule." : "Recommended rule.";
	const { review } = result;
	const question = ruleQuestion(result);
	const asks = review?.kind === "question" && question !== undefined;
	return [
		[`${known ? `${level} ` : ""}${escapeText(result.summary)}`],
		...(review?.kind === "unavailable" && review.why
			? [[`Could not be read: ${escapeText(whyText(review.why))}.`]]
			: []),
		...(asks && !result.summary.trimEnd().endsWith("?")
			? [[`Question: ${escapeText(question.text)}`]]
			: []),
		...(asks && question.hint ? [[`Hint: ${escapeText(question.hint)}`]] : []),
	];
}

/** Where a rule comes from: the pages a universal rule cites, or the words of the program's page for a rule of its pack. */
function sourceOf(
	result: Result,
	rule: RuleMeta | undefined,
	program: ProgramReport | undefined,
): string[] {
	if (isProgramResult(result)) {
		const page = result.page ?? program?.page;
		return [
			`Source: ${page ? link(`${program?.name ?? "the program"}'s page`, page) : "the program's page"}: "${escapeText(result.says)}"`,
		];
	}
	return rule ? sourceLine(rule) : [];
}

/** A result that is not a pass: its own heading, what was found, the evidence, the fix and the source. */
function attentionBlock(result: Result, program?: ProgramReport): Block {
	const rule = ruleById.get(result.ruleId);
	const title = escapeText(titleOf(result));
	return joinBlocks([
		[`#### ${statusLabel(result)}: ${title} (\`${result.ruleId}\`)`],
		...foundBlocks(result),
		["Evidence:", "", ...evidenceLines(result.evidence)],
		result.fix ? [`**How to fix:** ${escapeText(result.fix)}`] : [],
		sourceOf(result, rule, program),
	]);
}

const indent = (lines: readonly string[]) => lines.map((line) => `  ${line}`);

/**
 * A pass is one list item with its evidence under it, so a long report stays readable. It says what
 * was found; for a question a person answered, that is the rule's title, because the summary is the question.
 */
function passBlock(result: Result): Block {
	const title = titleOf(result);
	const found = result.answer
		? `${title}. Answered ${result.answer}.`
		: result.summary;
	return [
		`- **Pass** (\`${result.ruleId}\`): ${escapeText(found)}`,
		...indent(evidenceLines(result.evidence)),
	];
}

function areaOf(result: Result): Area | undefined {
	return ruleById.get(result.ruleId)?.area;
}

/** The results that are not "not applicable", what needs attention first and the passes after it, under no heading. */
function resultBlocks(
	results: readonly Result[],
	program?: ProgramReport,
): Block[] {
	const ordered = byAttention(results).filter((r) => r.status !== "na");
	const passes = ordered.filter((r) => r.status === "pass");
	const attention = ordered.filter((r) => r.status !== "pass");
	// After headings of their own, the passes need one too, or they read as part of the last of them.
	const passesHeading =
		attention.length > 0 ? [[`#### Passed (${passes.length})`]] : [];
	return [
		...attention.map((result) => attentionBlock(result, program)),
		...(passes.length > 0 ? [...passesHeading, passes.flatMap(passBlock)] : []),
	];
}

function areaBlocks(title: string, results: readonly Result[]): Block[] {
	const blocks = resultBlocks(results);
	return blocks.length === 0 ? [] : [[`### ${title}`], ...blocks];
}

/**
 * Every result that is not "not applicable", grouped by area in the order of the guidelines, what
 * needs attention first. A result of a rule the catalogue does not know is shown too, under "Other".
 */
function resultsBlocks(report: Report): Block[] {
	const groups = [
		...areas.map((area) => ({
			title: areaTitles[area],
			results: report.results.filter((result) => areaOf(result) === area),
		})),
		{
			title: "Other",
			results: report.results.filter((result) => areaOf(result) === undefined),
		},
	];
	const blocks = groups.flatMap(({ title, results }) =>
		areaBlocks(title, results),
	);
	return blocks.length === 0 ? [] : [["## Results by area"], ...blocks];
}

function notApplicableBlock(report: Report): Block {
	const ids = report.results
		.filter((result) => result.status === "na")
		.map((result) => result.ruleId);
	if (ids.length === 0) return [];
	return [
		"## Rules for other kinds of project",
		"",
		`These ${ids.length} rules are written for other kinds of project than this one, so they were not applied: ${codeIds(ids)}.`,
	];
}

/** The rules of a program's pack, under the program's name: where they come from, the counts, the results, and the rules that were not applied. */
function programSection(program: ProgramReport, checkedAt: string): Block[] {
	const notApplied = program.results
		.filter((result) => result.status === "na")
		.map((result) => result.ruleId);
	const note = programStatusNote(program, checkedAt);
	return [
		[`## Rules of ${escapeText(program.name)}`],
		[
			`These rules come from ${link(`${program.name}'s page`, program.page)}, read ${program.readOn}. They are checked on top of the rules above, and a required rule that is not met makes the verdict "needs changes".`,
			"",
			...(note === undefined ? [] : [escapeText(note), ""]),
			tallyLine(tally(program.results)),
		],
		...resultBlocks(program.results, program),
		...(notApplied.length > 0
			? [
					[
						`These ${notApplied.length} rules are written for other kinds of project than this one, so they were not applied: ${codeIds(notApplied)}.`,
					],
				]
			: []),
	];
}

/**
 * The full report as Markdown: the verdict and counts, what the submission was, why a verdict is
 * still open, every result with its evidence, fix and source, grouped by area with what needs
 * attention first, and the rules that were not applied. A program's own rules follow under its name.
 */
export function toMarkdown(report: Report): string {
	const blocks = [
		["# shipshape report"],
		verdictBlock(report),
		aboutBlock(report),
		openBlock(report),
		...resultsBlocks(report),
		notApplicableBlock(report),
		...(report.program
			? programSection(report.program, report.generatedAt)
			: []),
	];
	return `${joinBlocks(blocks).join("\n")}\n`;
}
