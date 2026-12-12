import { stopWords } from "../catalogue/description-words.ts";
import { normalise } from "./words.ts";

/** Where in a project a word can be looked for. */
export type Place = "README" | "packages" | "file names";

export type Claim = {
	/** The part of the description, as written. */
	text: string;
	/** The words of it that say something (the little words and generic ones are left out). */
	words: string[];
};

export type ClaimResult = Claim & {
	/** For each word, the places it was found; an empty list means nowhere. */
	found: Record<string, Place[]>;
};

/** What the words of the project are, by place. */
export type ProjectWords = Record<Place, ReadonlySet<string>>;

const maxClaims = 12;
const separators = /[,;.!?\n]+|\s+(?:and|plus|with)\s+|\s*[&+]\s*/i;
const suffixes = ["ing", "ly", "ed", "es", "s"];

/**
 * A word and what it may be a form of: "tracks" and "tracking" are forms of "track", "games" of
 * "game" and "gam" both. Two words match when their forms share one.
 */
function forms(word: string): string[] {
	const stems = suffixes
		.filter(
			(suffix) => word.length - suffix.length >= 3 && word.endsWith(suffix),
		)
		.map((suffix) => word.slice(0, -suffix.length));
	return [word, ...stems];
}

/** The words of some text in a form that can be compared: lower case, no punctuation. */
export function wordsOf(text: string): string[] {
	return normalise(text)
		.split(" ")
		.filter((word) => word !== "");
}

/** A set of words that matches by form: `has("tracking")` is true when `track` is in it. */
export function formSet(words: Iterable<string>): ReadonlySet<string> {
	const set = new Set<string>();
	for (const word of words) {
		for (const form of forms(word)) set.add(form);
	}
	return set;
}

/**
 * The claims a description makes: the description cut at commas, full stops, "and", "with" and "&",
 * each reduced to the words that say something. A part with no such words is not a claim. At most
 * twelve, in order.
 */
export function extractClaims(description: string): Claim[] {
	return description
		.split(separators)
		.map((part) => part.trim())
		.map((text) => ({
			text,
			words: [...new Set(wordsOf(text).filter((word) => !stopWords.has(word)))],
		}))
		.filter((claim) => claim.words.length > 0)
		.slice(0, maxClaims);
}

/** Where each word of each claim appears among the words of the project. */
export function locateClaims(
	claims: readonly Claim[],
	project: ProjectWords,
): ClaimResult[] {
	const places = Object.keys(project) as Place[];
	return claims.map((claim) => ({
		...claim,
		found: Object.fromEntries(
			claim.words.map((word) => [
				word,
				places.filter((place) =>
					forms(word).some((form) => project[place].has(form)),
				),
			]),
		),
	}));
}
