import { areaTitles } from "../catalogue/describe.ts";
import { ruleById } from "../catalogue/index.ts";
import { type CitedPage, citedPages } from "../catalogue/sources.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import { utcTime, whyText } from "../catalogue/why-text.ts";
import type { Result } from "../model/outcome.ts";
import type { OpenReason, Report } from "../model/report.ts";
import { type Area, areas, type RuleMeta } from "../model/rule.ts";
import { type Block, joinBlocks } from "./blocks.ts";
import { evidenceLines } from "./evidence.ts";
import { escapeText, link } from "./markdown-text.ts";
import { oneLine } from "./plain-text.ts";
import { byAttention, statusLabel, tally, tallyLine } from "./status-label.ts";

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
	return `- Project type: ${types.chosen.join(", ")} (${how})`;
}

function rateLimitLine(rateLimit: NonNullable<Report["rateLimit"]>): string {
	return `- GitHub requests left: ${rateLimit.remaining} of ${rateLimit.limit}, the limit resets at ${utcTime(rateLimit.resetAt)}`;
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
function foundBlocks(result: Result, rule: RuleMeta | undefined): Block[] {
	const level =
		rule?.level === "required" ? "Required rule." : "Recommended rule.";
	const { review } = result;
	const question = rule?.question;
	const asks = review?.kind === "question" && question !== undefined;
	return [
		[`${rule ? `${level} ` : ""}${escapeText(result.summary)}`],
		...(review?.kind === "unavailable" && review.why
			? [[`Could not be read: ${escapeText(whyText(review.why))}.`]]
			: []),
		...(asks && !result.summary.trimEnd().endsWith("?")
			? [[`Question: ${escapeText(question.text)}`]]
			: []),
		...(asks && question.hint ? [[`Hint: ${escapeText(question.hint)}`]] : []),
	];
}

/** A result that is not a pass: its own heading, what was found, the evidence, the fix and the source. */
function attentionBlock(result: Result): Block {
	const rule = ruleById.get(result.ruleId);
	const title = escapeText(rule?.title ?? result.ruleId);
	return joinBlocks([
		[`#### ${statusLabel(result)}: ${title} (\`${result.ruleId}\`)`],
		...foundBlocks(result, rule),
		["Evidence:", "", ...evidenceLines(result.evidence)],
		result.fix ? [`**How to fix:** ${escapeText(result.fix)}`] : [],
		rule ? sourceLine(rule) : [],
	]);
}

const indent = (lines: readonly string[]) => lines.map((line) => `  ${line}`);

/**
 * A pass is one list item with its evidence under it, so a long report stays readable. It says what
 * was found; for a question a person answered, that is the rule's title, because the summary is the question.
 */
function passBlock(result: Result): Block {
	const title = ruleById.get(result.ruleId)?.title ?? result.ruleId;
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

function areaBlocks(title: string, results: readonly Result[]): Block[] {
	const ordered = byAttention(results).filter((r) => r.status !== "na");
	if (ordered.length === 0) return [];
	const passes = ordered.filter((r) => r.status === "pass");
	const attention = ordered.filter((r) => r.status !== "pass");
	// After headings of their own, the passes need one too, or they read as part of the last of them.
	const passesHeading =
		attention.length > 0 ? [[`#### Passed (${passes.length})`]] : [];
	return [
		[`### ${title}`],
		...attention.map(attentionBlock),
		...(passes.length > 0 ? [...passesHeading, passes.flatMap(passBlock)] : []),
	];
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

/**
 * The full report as Markdown: the verdict and counts, what the submission was, why a verdict is
 * still open, every result with its evidence, fix and source, grouped by area with what needs
 * attention first, and the rules that were not applied.
 */
export function toMarkdown(report: Report): string {
	const blocks = [
		["# shipshape report"],
		verdictBlock(report),
		aboutBlock(report),
		openBlock(report),
		...resultsBlocks(report),
		notApplicableBlock(report),
	];
	return `${joinBlocks(blocks).join("\n")}\n`;
}
