import { areaTitles } from "../catalogue/describe.ts";
import type { ProgramPack } from "../model/program.ts";
import type { RuleMeta } from "../model/rule.ts";

/** What a search looks in: the id, the title, the area, the fix advice and the question. */
function haystack(rule: RuleMeta): string {
	return [
		rule.id,
		rule.title,
		areaTitles[rule.area],
		rule.fix,
		rule.question?.text ?? "",
	]
		.join(" ")
		.toLowerCase();
}

/**
 * The programs with the rules of theirs that match a search, and only the programs that have any.
 * The search looks in the program's name, the rule's id and title, what the page says and the fix advice.
 */
export function searchPrograms(
	packs: readonly ProgramPack[],
	query: string,
): ProgramPack[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	return packs
		.map((pack) => ({
			...pack,
			rules: pack.rules.filter((rule) => {
				const text = [pack.name, rule.id, rule.title, rule.says, rule.fix]
					.join(" ")
					.toLowerCase();
				return words.every((word) => text.includes(word));
			}),
		}))
		.filter((pack) => pack.rules.length > 0);
}

/**
 * The rules that match a search. Every word of the search must appear somewhere in the
 * rule (case ignored), so "readme setup" finds `README-SETUP` and a search of nothing finds them all.
 */
export function searchRules(
	rules: readonly RuleMeta[],
	query: string,
): RuleMeta[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	return rules.filter((rule) =>
		words.every((word) => haystack(rule).includes(word)),
	);
}
