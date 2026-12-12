import { rememberLong } from "./remember.ts";

const cjk = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
const wordPattern = new RegExp(
	`[${cjk}]|[\\p{L}\\p{N}][\\p{L}\\p{N}'’_-]*`,
	"gu",
);
const urlPattern = /\b(?:https?:\/\/|www\.)\S+/gi;

/** Lower case, letters and digits only, one space between words: "Quick-start 🚀!" is "quick start". */
export const normalise = rememberLong((text) =>
	text
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim(),
);

/** The number of words in some text. A web address is not a word; each Chinese or Japanese character is one. */
export function countWords(text: string): number {
	return text.replace(urlPattern, " ").match(wordPattern)?.length ?? 0;
}

/** Whether text with a space at each end contains a normalised phrase as whole words. */
const paddedHas = (padded: string, phrase: string): boolean =>
	phrase !== "" && padded.includes(` ${phrase} `);

/** Whether normalised text contains a normalised phrase as whole words. */
export function containsPhrase(text: string, phrase: string): boolean {
	return paddedHas(` ${text} `, phrase);
}

/**
 * `work` applied to each term of a list, remembered for the list itself. The term lists are
 * constants that every report searches, and a report searched them by normalising each term again
 * (thousands of times), so most of its time went there.
 */
function mapTerms(
	cache: WeakMap<readonly string[], string[]>,
	terms: readonly string[],
	work: (term: string) => string,
): string[] {
	let mapped = cache.get(terms);
	if (!mapped) {
		mapped = terms.map(work);
		cache.set(terms, mapped);
	}
	return mapped;
}
const normalisedTerms = new WeakMap<readonly string[], string[]>();
const foldedTerms = new WeakMap<readonly string[], string[]>();

/** The terms (as written in the list) that some text contains as whole words. */
export function termsIn(text: string, terms: readonly string[]): string[] {
	const padded = ` ${normalise(text)} `;
	const phrases = mapTerms(normalisedTerms, terms, normalise);
	return terms.filter((_, i) => paddedHas(padded, phrases[i] ?? ""));
}

const foldWord = (word: string): string =>
	word.replace(/ies$/, "y").replace(/(?<!s)s$/, "");

/** Normalised text with plurals folded, so that "batteries" and "battery", "LEDs" and "led" are the same word. */
export const fold = rememberLong((text) =>
	normalise(text).split(" ").map(foldWord).join(" "),
);

/** The terms (as written in the list) that some text contains as whole words, whether singular or plural. */
export function foldedTermsIn(
	text: string,
	terms: readonly string[],
): string[] {
	const folded = ` ${fold(text)} `;
	const phrases = mapTerms(foldedTerms, terms, fold);
	return terms.filter((_, i) => folded.includes(` ${phrases[i]} `));
}
