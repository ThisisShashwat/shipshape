import {
	accountWords,
	featureHeadingWords,
	keyWords,
	listCues,
	notFeatureHeadingWords,
	optionalCues,
	requiredCues,
	serviceWords,
} from "../catalogue/effort-words.ts";
import type { Stance, StatedTerm } from "../model/readme.ts";
import { readBlocks } from "./readme-blocks.ts";
import { parseReadme } from "./readme-parse.ts";
import { rememberLong } from "./remember.ts";
import { containsPhrase, normalise } from "./words.ts";

/** What a README names that trying the project may take beyond opening it: accounts, keys and tokens, services to run. */
export type EffortTerms = {
	accounts: StatedTerm[];
	keys: StatedTerm[];
	services: StatedTerm[];
};

/** "env" alone, not part of a longer word or of ".env", and not before a word that makes it a setting ("env vars", "env file", "env-example"). */
const bareEnv =
	/(?<![.\w])env\b(?![ \t-]+(?:files?|vars?|variables?|examples?|samples?)\b)/gi;

/**
 * ".env" is searched for as the word "env", because `normalise` drops the dot, so every other "env"
 * would read as a file of settings too: "a virtual env", "the filter env" of a synthesizer,
 * `$env:PORT`, `dev:start-env`, "MKR ENV Shield". Those are spelled out as the "environment" they
 * abbreviate before a search for the terms, which no term matches. A dot before it, or a word after
 * it that makes it a setting, keeps it.
 */
export const withoutBareEnv = (text: string): string =>
	text.replace(bareEnv, "environment");

/** The text cut into sentences, clauses after a semicolon and lines, each normalised. */
function clausesOf(text: string): string[] {
	return text
		.split(/(?<=[.!?;])\s+|\n+/)
		.map(normalise)
		.filter((clause) => clause !== "");
}

const hasCue = (clause: string, cues: readonly string[]): boolean =>
	cues.some((cue) => containsPhrase(clause, normalise(cue)));

/** How one sentence presents the term in it: an optional cue wins, so "not required" is optional. */
function stanceOfClause(clause: string): Stance {
	if (hasCue(clause, optionalCues)) return "optional";
	if (hasCue(clause, listCues)) return "listed";
	if (hasCue(clause, requiredCues)) return "required";
	return "mentioned";
}

/** One stance for a term named in several sentences: a need anywhere counts, optional and listed only when nothing else is said. */
function combine(stances: readonly Stance[]): Stance {
	const needs = stances.filter(
		(stance) => stance === "required" || stance === "mentioned",
	);
	if (needs.length === 0) {
		return stances.includes("optional") ? "optional" : "listed";
	}
	return needs.includes("required") ? "required" : "mentioned";
}

/**
 * The terms (as written in the list) that some text contains as whole words, each with how the
 * sentences that name it present it: required, optional, one of a list of things the project
 * handles, or just mentioned. In the order of the list.
 */
export function statedTerms(
	text: string,
	terms: readonly string[],
): StatedTerm[] {
	const clauses = clausesOf(text);
	return terms.flatMap((term) => {
		const phrase = normalise(term);
		const stances = clauses
			.filter((clause) => containsPhrase(clause, phrase))
			.map(stanceOfClause);
		return stances.length === 0 ? [] : [{ term, stance: combine(stances) }];
	});
}

/** The accounts, keys and services a README names, each with how it presents them. Remembered for a long text, so shared: do not change it. */
export const effortTerms = rememberLong(
	(text: string): EffortTerms => ({
		accounts: statedTerms(text, accountWords),
		keys: statedTerms(withoutBareEnv(text), keyWords),
		services: statedTerms(text, serviceWords),
	}),
);

const mostItems = 8;

/**
 * The items of the README's list of features: the list items under a heading such as "Features" or
 * "What it does", up to the next heading of the same or a higher level. At most eight. Read from
 * the Markdown tree, so a bullet in a code block is not an item. Remembered for a long text (it
 * parses all of it), so the list is shared: do not change it.
 */
export const featureItems = rememberLong((markdown: string): string[] => {
	const items: string[] = [];
	let level: number | undefined;
	for (const block of readBlocks(parseReadme(markdown))) {
		if (block.kind === "heading") {
			if (level !== undefined && block.level <= level) level = undefined;
			const heading = normalise(block.text);
			const isFeatures =
				featureHeadingWords.some((word) => containsPhrase(heading, word)) &&
				!notFeatureHeadingWords.some((word) => containsPhrase(heading, word));
			if (level === undefined && isFeatures) level = block.level;
		} else if (
			level !== undefined &&
			block.kind === "prose" &&
			block.form === "list" &&
			items.length < mostItems
		) {
			items.push(block.text);
		}
	}
	return items;
});
