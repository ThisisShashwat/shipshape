import { headingExclusions, headingWords } from "../catalogue/readme-words.ts";
import type { SectionKind } from "../model/readme.ts";
import { containsPhrase, normalise } from "./words.ts";

const kinds = Object.keys(headingWords) as SectionKind[];

/** What a heading says its section is about: "Quick-start 🚀" is `setup` and `run`, "Running tests" is neither. */
export function headingKinds(heading: string): SectionKind[] {
	const text = normalise(heading);
	return kinds.filter((kind) => {
		const excluded = (headingExclusions[kind] ?? []).some((word) =>
			containsPhrase(text, word),
		);
		return (
			!excluded &&
			headingWords[kind].some((phrase) =>
				containsPhrase(text, normalise(phrase)),
			)
		);
	});
}
