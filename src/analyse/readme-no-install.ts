import {
	noInstallStatements,
	triedElsewhere,
} from "../catalogue/readme-words.ts";

const longestSentence = 160;

/**
 * The first sentence of a README that says nothing has to be installed ("No install. Python 3.8 or
 * newer, standard library only."), for a tool that is run from its own files. A sentence that also
 * speaks of a hosted or online way to try the project is not one: it is about that, not about
 * running the project here. Undefined when no sentence says so.
 */
export function noInstallSentence(text: string): string | undefined {
	return text
		.split(/(?<=[.!?])\s+|\r?\n+/)
		.map((sentence) => sentence.trim())
		.find(
			(sentence) =>
				noInstallStatements.some((pattern) => pattern.test(sentence)) &&
				!triedElsewhere.test(sentence),
		)
		?.slice(0, longestSentence);
}
