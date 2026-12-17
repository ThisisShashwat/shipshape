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
			const facts = `${rule.level}, ${rule.mode}, ${appliesLabel(rule.appliesTo)}`;
			return `  ${style(["bold"], rule.id.padEnd(width))}  ${rule.title}\n  ${" ".repeat(width)}  ${style(["dim"], facts)}`;
		}),
	]);
	const summary = `${rules.length} rules.`;
	return `${[...blocks.map((block) => block.join("\n")), summary].join("\n\n")}\n`;
}

type RuleJson = {
	id: string;
	title: string;
	area: string;
	appliesTo: RuleMeta["appliesTo"];
	level: RuleMeta["level"];
	mode: RuleMeta["mode"];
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
		fix: rule.fix,
		...(rule.question ? { question: rule.question } : {}),
		sources: citedPages(rule),
	};
}

/** The rules as JSON: the data a program needs to list them, with the pages they come from. */
export function rulesToJson(rules: readonly RuleMeta[]): string {
	return `${JSON.stringify({ schemaVersion: 1, rules: rules.map(ruleJson) }, null, 2)}\n`;
}
