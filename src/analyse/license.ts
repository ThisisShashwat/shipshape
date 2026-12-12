import {
	noDerivativesPatterns,
	nonCommercialPatterns,
	openLicenseIds,
	openLicensePatterns,
} from "../catalogue/licenses.ts";

/** What a license lets others do with the code, as far as its SPDX id shows. */
export type LicenseKind =
	/** Anyone can view, modify and share it. */
	| "open"
	/** The code can be read but a changed version cannot be shared. */
	| "no-derivatives"
	/** Open to read and change, but not for commercial use. */
	| "non-commercial"
	/** An id the lists do not know. */
	| "unknown";

const openIds = new Set(openLicenseIds.map((id) => id.toLowerCase()));

function matchesAny(patterns: readonly RegExp[], id: string): boolean {
	return patterns.some((pattern) => pattern.test(id));
}

/** Sort an SPDX license id into what it allows. Case does not matter. */
export function classifyLicense(spdxId: string): LicenseKind {
	const id = spdxId.trim();
	if (matchesAny(noDerivativesPatterns, id)) return "no-derivatives";
	if (matchesAny(nonCommercialPatterns, id)) return "non-commercial";
	if (openIds.has(id.toLowerCase()) || matchesAny(openLicensePatterns, id)) {
		return "open";
	}
	return "unknown";
}
