const cjk = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
const wordPattern = new RegExp(
	`[${cjk}]|[\\p{L}\\p{N}][\\p{L}\\p{N}'’_-]*`,
	"gu",
);
const urlPattern = /\b(?:https?:\/\/|www\.)\S+/gi;

/** Lower case, letters and digits only, one space between words: "Quick-start 🚀!" is "quick start". */
export function normalise(text: string): string {
	return text
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();
}

/** The number of words in some text. A web address is not a word; each Chinese or Japanese character is one. */
export function countWords(text: string): number {
	return text.replace(urlPattern, " ").match(wordPattern)?.length ?? 0;
}

/** Whether normalised text contains a normalised phrase as whole words. */
export function containsPhrase(text: string, phrase: string): boolean {
	return phrase !== "" && ` ${text} `.includes(` ${phrase} `);
}

/** The terms (as written in the list) that some text contains as whole words. */
export function termsIn(text: string, terms: readonly string[]): string[] {
	const normalised = normalise(text);
	return terms.filter((term) => containsPhrase(normalised, normalise(term)));
}

const foldWord = (word: string): string =>
	word.replace(/ies$/, "y").replace(/(?<!s)s$/, "");

/** Normalised text with plurals folded, so that "batteries" and "battery", "LEDs" and "led" are the same word. */
export const fold = (text: string): string =>
	normalise(text).split(" ").map(foldWord).join(" ");

/** The terms (as written in the list) that some text contains as whole words, whether singular or plural. */
export function foldedTermsIn(
	text: string,
	terms: readonly string[],
): string[] {
	const folded = ` ${fold(text)} `;
	return terms.filter((term) => folded.includes(` ${fold(term)} `));
}
