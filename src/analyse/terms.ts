import {
	accountWords,
	featureHeadingWords,
	keyWords,
	serviceWords,
} from "../catalogue/effort-words.ts";
import { readBlocks } from "./readme-blocks.ts";
import { parseReadme } from "./readme-parse.ts";
import { containsPhrase, normalise, termsIn } from "./words.ts";

/** What a README says trying the project takes beyond opening it: accounts, keys and tokens, services to run. */
export type EffortTerms = {
	accounts: string[];
	keys: string[];
	services: string[];
};

export function effortTerms(text: string): EffortTerms {
	return {
		accounts: termsIn(text, accountWords),
		keys: termsIn(text, keyWords),
		services: termsIn(text, serviceWords),
	};
}

const mostItems = 8;

/**
 * The items of the README's list of features: the list items under a heading such as "Features" or
 * "What it does", up to the next heading of the same or a higher level. At most eight. Read from
 * the Markdown tree, so a bullet in a code block is not an item.
 */
export function featureItems(markdown: string): string[] {
	const items: string[] = [];
	let level: number | undefined;
	for (const block of readBlocks(parseReadme(markdown))) {
		if (block.kind === "heading") {
			if (level !== undefined && block.level <= level) level = undefined;
			const heading = normalise(block.text);
			const isFeatures = featureHeadingWords.some((word) =>
				containsPhrase(heading, word),
			);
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
}
