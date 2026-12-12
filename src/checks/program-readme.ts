import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
import { unreadableLanguageOf } from "./readme-language.ts";
import { readReadme } from "./readme-read.ts";
import { counted, listed } from "./text.ts";

type Of<K extends Predicate["kind"]> = Extract<Predicate, { kind: K }>;

/** The words among `words` that a text holds, in the order given, ignoring case. */
const foundIn = (words: readonly string[], text: string): string[] => {
	const lower = text.toLowerCase();
	return words.filter((word) => lower.includes(word.toLowerCase()));
};

/**
 * A README that has none of the words, or one that is not in English and so cannot be judged by
 * them: the words are looked for in English, and a section that could not be read is not missing.
 */
function missing(
	facts: Facts,
	words: readonly string[],
	summary: string,
	evidence: Evidence[],
): Outcome {
	return (
		unreadableLanguageOf(facts, `any of: ${words.join(", ")}`, evidence) ?? {
			kind: "notMet",
			summary,
			evidence,
		}
	);
}

export function readmeMentions(
	{ words }: Of<"readmeMentions">,
	facts: Facts,
): Outcome {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const found = foundIn(words, read.readme.text);
	const evidence: Evidence[] = [
		{
			label: "Looked for",
			value: words.join(", "),
			url: read.source.url,
			source: read.source,
		},
		{ label: "Found", value: listed(found) },
	];
	return found.length > 0
		? {
				kind: "met",
				summary: `The README mentions ${listed(found, 3)}.`,
				evidence,
			}
		: missing(
				facts,
				words,
				`The README does not mention ${words.join(" or ")}.`,
				evidence,
			);
}

export function readmeSection(
	{ words }: Of<"readmeSection">,
	facts: Facts,
): Outcome {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { headings } = read.readme.summary;
	const matching = headings
		.filter((heading) => foundIn(words, heading.text).length > 0)
		.map((heading) => heading.text);
	const evidence: Evidence[] = [
		{
			label: "Looked for",
			value: `a heading with ${words.join(" or ")}`,
			url: read.source.url,
			source: read.source,
		},
		{
			label: "Headings",
			value: listed(
				headings.map((heading) => heading.text),
				10,
			),
		},
	];
	return matching.length > 0
		? {
				kind: "met",
				summary: `The README has a section headed "${matching[0]}".`,
				evidence,
			}
		: missing(
				facts,
				words,
				`The README has no heading with ${words.join(" or ")} in it.`,
				evidence,
			);
}

export function readmeImagesAtLeast(
	{ count }: Of<"readmeImagesAtLeast">,
	facts: Facts,
): Outcome {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const pictures = read.readme.summary.images.filter((image) => !image.badge);
	const evidence: Evidence[] = [
		{
			label: "Pictures in the README",
			value: String(pictures.length),
			url: read.source.url,
			source: read.source,
		},
	];
	return pictures.length >= count
		? {
				kind: "met",
				summary: `The README shows ${counted(pictures.length, "picture")}.`,
				evidence,
			}
		: {
				kind: "notMet",
				summary: `The README shows ${counted(pictures.length, "picture")}, and the program asks for ${count}.`,
				evidence,
			};
}
