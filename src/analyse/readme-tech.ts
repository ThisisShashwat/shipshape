import {
	notTechnology,
	techBoundaryWords,
	techFillerWords,
	techPhrases,
} from "../catalogue/readme-words.ts";

/**
 * A phrase of `techPhrases` and the words after it, up to the end of the sentence or line. A dot
 * inside a name ("Node.js") does not end the sentence; a dot before a space does. Only spaces and
 * tabs follow the phrase, so a heading such as "Uses" does not take the next paragraph for its tools.
 */
const statement = new RegExp(
	`\\b(${techPhrases.join("|")})[ \\t]+((?:[^\\n.;!?]|\\.(?=\\S)){1,80})`,
	"gi",
);

const linkTarget = /\]\([^)]*\)/g;
const markup = /[[\]()*_`<>,|:]/g;

/**
 * "Built in" alone in a table cell ("| Built in | Read more |") heads a column of built-in features,
 * which is not a sentence about the tools. The cell after "Built with" is the tools, so only "built in" is held back.
 */
const isColumnHeading = (phrase = "", after = ""): boolean =>
	phrase.toLowerCase() === "built in" && after.startsWith("|");

/**
 * How many technologies a sentence has to name when the first thing after the phrase is not one:
 * "made with love, Flutter and Appwrite". One named right after the phrase is enough: "made using
 * the Django framework".
 */
export const technologiesLater = 2;

/**
 * What a README says it is made with, in a sentence or a heading: "built with Flutter and
 * Appwrite", "written in Rust". A name counts when it is capitalised or is one the repository itself
 * shows (`known`, in any case), and is not a feeling or a place ("made with love"). The words after
 * the phrase end at a word such as "for" or "with". One name is enough when it comes right after the
 * phrase (past "the" or "a"); names further on count only from `technologiesLater` of them. Returns
 * the phrase and the names, or nothing.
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
		if (isColumnHeading(match[1], match[2])) continue;
		const words = (match[2] ?? "")
			.replace(linkTarget, " ")
			.replace(markup, " ")
			.split(/\s+/)
			.filter(Boolean);
		const end = words.findIndex((word) =>
			techBoundaryWords.includes(word.toLowerCase()),
		);
		const named = end < 0 ? words : words.slice(0, end);
		const first = named.find(
			(word) => !techFillerWords.includes(word.toLowerCase()),
		);
		const technologies = new Set(
			named.filter(isTechnology).map((word) => word.toLowerCase()),
		);
		if (
			(first !== undefined && isTechnology(first)) ||
			technologies.size >= technologiesLater
		) {
			return `${match[1]} ${named.join(" ")}`;
		}
	}
	return undefined;
}
