import { appliesLabel, describeRules } from "../catalogue/describe.ts";
import { type CitedPage, citedPages } from "../catalogue/sources.ts";
import type { Question, RuleMeta } from "../model/rule.ts";
import { plain, type Style } from "./style.ts";

/** The rules for a terminal: by area, each with its id, level, mode, who it is for, and its title. */
export function rulesToText(
	rules: readonly RuleMeta[],
	style: Style = plain,
): string {
	const width = Math.max(0, ...rules.map((rule) => rule.id.length));
	const blocks = describeRules(rules).map(({ title, rules: inArea }) => [
		style(["bold"], title),
		...inArea.map((rule) => {
			const later = rule.milestone === undefined ? "" : "  (later)";
			const facts = `${rule.level}, ${rule.mode}, ${appliesLabel(rule.appliesTo)}`;
			return `  ${style(["bold"], rule.id.padEnd(width))}  ${rule.title}${later}\n  ${" ".repeat(width)}  ${style(["dim"], facts)}`;
		}),
	]);
	const later = rules.filter((rule) => rule.milestone !== undefined).length;
	const summary =
		later === 0
			? `${rules.length} rules.`
			: `${rules.length} rules, ${later} of them planned for a later version.`;
	return `${[...blocks.map((block) => block.join("\n")), summary].join("\n\n")}\n`;
}

type RuleJson = {
	id: string;
	title: string;
	area: string;
	appliesTo: RuleMeta["appliesTo"];
	level: RuleMeta["level"];
	mode: RuleMeta["mode"];
	/** 1 for the first version, 2 for a rule planned for a later one. */
	milestone: 1 | 2;
	fix: string;
	question?: Question;
	sources: CitedPage[];
};

function ruleJson(rule: RuleMeta): RuleJson {
	return {
		id: rule.id,
		title: rule.title,
		area: rule.area,
		appliesTo: rule.appliesTo,
		level: rule.level,
		mode: rule.mode,
		milestone: rule.milestone ?? 1,
		fix: rule.fix,
		...(rule.question ? { question: rule.question } : {}),
		sources: citedPages(rule),
	};
}

/** The rules as JSON: the data a program needs to list them, with the pages they come from. */
export function rulesToJson(rules: readonly RuleMeta[]): string {
	return `${JSON.stringify({ schemaVersion: 1, rules: rules.map(ruleJson) }, null, 2)}\n`;
}
