import {
	noDependencyStatements,
	noInstallStatements,
	opensPageStatements,
	triedElsewhere,
} from "../catalogue/readme-words.ts";

const longestSentence = 160;

/** The first sentence (or line) of a README that matches one of the patterns and passes the filter, cut to a length that fits a row of evidence. */
function firstSentenceSaying(
	text: string,
	patterns: readonly RegExp[],
	allowed: (sentence: string) => boolean = () => true,
): string | undefined {
	return text
		.split(/(?<=[.!?])\s+|\r?\n+/)
		.map((sentence) => sentence.trim())
		.find(
			(sentence) =>
				patterns.some((pattern) => pattern.test(sentence)) && allowed(sentence),
		)
		?.slice(0, longestSentence);
}

/**
 * The first sentence of a README that says nothing has to be installed ("No install. Python 3.8 or
 * newer, standard library only."), for a tool that is run from its own files. A sentence that also
 * speaks of a hosted or online way to try the project is not one: it is about that, not about
 * running the project here. Undefined when no sentence says so.
 */
export function noInstallSentence(text: string): string | undefined {
	return firstSentenceSaying(
		text,
		noInstallStatements,
		(sentence) => !triedElsewhere.test(sentence),
	);
}

/**
 * The first sentence of a README that tells the reader to open a page of the project in a browser
 * ("Open `index.html` in a modern browser."), which is how a page that runs from its own files is
 * started. Undefined when no sentence says so.
 */
export function opensPageSentence(text: string): string | undefined {
	return firstSentenceSaying(text, opensPageStatements);
}

/**
 * The first sentence of a README that says the project has no packages to get ("Standard library
 * only", "No third-party packages", "Zero dependencies"), so that there is no requirements file to
 * write. Undefined when no sentence says so.
 */
export function noDependenciesSentence(text: string): string | undefined {
	return firstSentenceSaying(text, noDependencyStatements);
}
