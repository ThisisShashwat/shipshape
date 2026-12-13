/**
 * Plain phrases of a license text, for a license GitHub could not name (a custom text, or a known one
 * with extra clauses). Each pattern is matched against the text with case and punctuation removed and
 * one space between words ("non-commercial" is "non commercial"), the way `normalise` writes it.
 * They are few and plain on purpose: a text they do not decide is left to the reader.
 */

/** The text lets others use and change the code. Using alone is not enough: the guidelines ask for changing too. */
export const grantPatterns: readonly RegExp[] = [
	/\bpermission is hereby granted\b/,
	/\bredistribution and use in source and binary forms\b/,
	/\b(?:you may|you can|you are free to|you are allowed to|free to|permission to|permitted to|allowed to|anyone may|anyone can)(?: \w+){0,6} (?:modify|change|edit|adapt|fork|remix|build upon)\b/,
	/\bfree and unencumbered software\b/,
	/\bdedicated to the public domain\b/,
	/\blicensed under the (?:apache license|gnu general public license|gnu lesser general public license|gnu affero general public license|mozilla public license)\b/,
	// The standard texts that open with their own title and grant in their own words (the Mozilla and
	// Eclipse licenses, and the CC0 deed), found on a Codeberg project whose host names no license.
	/\bmozilla public license (?:version|v) 2 0\b/,
	/\beclipse public license (?:version|v) [12] 0\b/,
	/\bcreative commons (?:zero|cc0)\b/,
	/\bdedicated the work to the public domain\b/,
	// A Creative Commons notice ("This work is licensed under CC BY-SA 4.0", or the deed's long
	// sentence) is the form the license chooser hands out, so it is not the legal text that a host
	// names a license from. Attribution and attribution-sharealike let others change and sell the
	// work; the forms with a non-commercial or no-derivatives term do not match here.
	/\bcc by(?: sa)? [1-4] [05]\b/,
	/\bcreative commons attribution(?: share ?alike)? [1-4] [05]\b/,
	/\bcc0\b/,
];

/** The text forbids sharing a changed version, or changing the code at all. */
export const noDerivativesTextPatterns: readonly RegExp[] = [
	/\bno ?derivatives?\b/,
	/\bcc by(?: nc)? nd\b/,
	/\bno modifications?\b/,
	// "do not modify the License" (the Apache text, about its NOTICE file) and "not to modify this License"
	// (the Business Source License's text) are about the license, not the code.
	/\b(?:not|never) (?:to )?(?:be )?(?:modify|modified|alter|altered|change|changed|edit|edited|adapt|adapted)\b(?! (?:the|this) licen[cs]e\b)/,
];

/** The text forbids commercial use. */
export const nonCommercialTextPatterns: readonly RegExp[] = [
	// "for any purpose, commercial or non-commercial" (the Unlicense) grants both: it is no ban. Nor is the
	// GNU GPL version 2's "This alternative is allowed only for noncommercial distribution", which is about one
	// way of offering the source.
	/(?<!\bcommercial (?:or|and) )(?<!\balternative is allowed only for )\bnon ?commercial\b(?! (?:or|and) commercial\b)/,
	/\bcc by nc\b/,
	/\bno commercial (?:use|purposes?)\b/,
	// Only filler words may stand between "not" and "commercial": "does not prohibit commercial use" is no ban.
	/\bnot (?:(?:be|use|used|it|this|them|code|software|for|in|any|the) )+commercial (?:use|purposes?)\b/,
];

/** The text reserves every right, which grants nothing on its own. */
export const allRightsReservedPattern = /\ball rights reserved\b/;
