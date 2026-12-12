import {
	notTechnology,
	techBoundaryWords,
	techPhrases,
} from "../catalogue/readme-words.ts";

/**
 * A phrase of `techPhrases` and the words after it, up to the end of the sentence or line. A dot
 * inside a name ("Node.js") does not end the sentence; a dot before a space does.
 */
const statement = new RegExp(
	`\\b(${techPhrases.join("|")})\\s+((?:[^\\n.;!?]|\\.(?=\\S)){1,80})`,
	"gi",
);

const linkTarget = /\]\([^)]*\)/g;
const markup = /[[\]()*_`<>,|:]/g;

/** How many technologies a sentence has to name, as README-TECH asks for two names from the repository. */
export const technologiesStated = 2;

/**
 * What a README says it is made with, in a sentence or a heading, when it names at least
 * `technologiesStated` technologies: "built with Flutter and Appwrite". A name counts when it is
 * capitalised or is one the repository itself shows (`known`, in any case), and is not a feeling
 * ("made with love"). The words after the phrase end at a word such as "for" or "with". Returns the
 * phrase and the names, or nothing.
 */
export function statedTechnology(
	text: string,
	known: readonly string[] = [],
): string | undefined {
	const names = new Set(known.map((name) => name.toLowerCase()));
	const isTechnology = (word: string): boolean =>
		!notTechnology.includes(word.toLowerCase()) &&
		(/^[A-Z]/.test(word) || names.has(word.toLowerCase()));
	for (const match of text.matchAll(statement)) {
		const words = (match[2] ?? "")
			.replace(linkTarget, " ")
			.replace(markup, " ")
			.split(/\s+/)
			.filter(Boolean);
		const end = words.findIndex((word) =>
			techBoundaryWords.includes(word.toLowerCase()),
		);
		const named = end < 0 ? words : words.slice(0, end);
		const technologies = new Set(
			named.filter(isTechnology).map((word) => word.toLowerCase()),
		);
		if (technologies.size >= technologiesStated) {
			return `${match[1]} ${named.join(" ")}`;
		}
	}
	return undefined;
}
