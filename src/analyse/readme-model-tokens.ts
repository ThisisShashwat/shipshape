import {
	credentialTokenPrefix,
	languageModelWords,
} from "../catalogue/readme-words.ts";
import { termsIn } from "./words.ts";

/** How far back from a "token" to look for the word that makes it a credential. */
const lookBack = 20;

/**
 * The text with the "token" of a language model left out: in a README about language models a
 * token is a piece of text ("token budget", "the next token"), and only one that follows a word
 * like API, bot or GitHub, or is written in capitals (`HF_TOKEN`, `TOKEN=`), is a credential. A
 * README that is not about language models is returned as it is.
 */
export function withoutModelTokens(text: string): string {
	if (termsIn(text, languageModelWords).length === 0) return text;
	// An underscore separates words here, as in `prompt_token_count` (the search for settings reads it so).
	return text.replace(
		/(?<![A-Za-z0-9])tokens?(?![A-Za-z0-9])/gi,
		(word, offset: number) => {
			if (word === word.toUpperCase()) return word;
			const before = text.slice(Math.max(0, offset - lookBack), offset);
			return credentialTokenPrefix.test(before) ? word : " ";
		},
	);
}
