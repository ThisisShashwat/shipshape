import {
	allRightsReservedPattern,
	grantPatterns,
	noDerivativesTextPatterns,
	nonCommercialTextPatterns,
} from "../catalogue/license-text.ts";
import { normalise } from "./words.ts";

/** What the text of a license file says it lets others do, as far as its plain phrases show. */
export type LicenseTextKind =
	/** It lets others use and change the code. */
	| "open"
	/** It forbids sharing a changed version, or changing the code. */
	| "no-derivatives"
	/** It forbids commercial use. */
	| "non-commercial"
	/** It reserves every right and grants none. */
	| "all-rights-reserved"
	/** Neither, or the phrases disagree: a person has to read it. */
	| "unclear";

export type LicenseTextReading = {
	kind: LicenseTextKind;
	/** The words that decided it, in lower case without punctuation. Absent for `unclear`. */
	phrase?: string;
};

/** The first of the patterns that the text matches, as the words it matched. */
function firstMatch(
	patterns: readonly RegExp[],
	text: string,
): string | undefined {
	for (const pattern of patterns) {
		const found = pattern.exec(text);
		if (found) return found[0];
	}
	return undefined;
}

/**
 * Read the text of a license file for the license GitHub could not name. A grant to use and change
 * the code wins over "all rights reserved" (MIT-licensed files often carry both), a grant beside a
 * ban on changes is `unclear` (the text disagrees with itself), and a text that only says every right
 * is reserved is not open. When the text was cut short, a reading that rests on a phrase being
 * absent ("all rights reserved" and nothing else) cannot be trusted, so it is `unclear`.
 */
export function readLicenseText(
	text: string,
	truncated = false,
): LicenseTextReading {
	const words = normalise(text);
	const grant = firstMatch(grantPatterns, words);
	const noChanges = firstMatch(noDerivativesTextPatterns, words);
	const noCommercial = firstMatch(nonCommercialTextPatterns, words);
	if (grant !== undefined) {
		if (noChanges !== undefined) return { kind: "unclear" };
		if (noCommercial !== undefined) {
			return { kind: "non-commercial", phrase: noCommercial };
		}
		return { kind: "open", phrase: grant };
	}
	if (noChanges !== undefined) {
		return { kind: "no-derivatives", phrase: noChanges };
	}
	if (noCommercial !== undefined) {
		return { kind: "non-commercial", phrase: noCommercial };
	}
	const reserved = allRightsReservedPattern.exec(words)?.[0];
	if (reserved !== undefined && !truncated) {
		return { kind: "all-rights-reserved", phrase: reserved };
	}
	return { kind: "unclear" };
}

/** The first non-empty lines of a text, joined, for evidence: enough to see what the file is. */
export function firstLines(text: string, lines = 4, longest = 300): string {
	const kept = text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line !== "")
		.slice(0, lines)
		.join(" / ");
	return kept.length > longest ? `${kept.slice(0, longest)}…` : kept;
}
