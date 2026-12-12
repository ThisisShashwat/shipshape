/**
 * Common English words that other languages with a Latin script use rarely or never: the words a
 * guess at "is this README in English?" counts. Words that are also ordinary words elsewhere
 * (German `was` and `an`, Dutch `is`, Polish and Czech `to`, Danish and Norwegian `for`, Portuguese
 * `as` and `do`, Spanish `no`, French `on`, Italian `in`) are left out, so that a README in one of
 * those languages does not look English by accident.
 */
export const englishFunctionWords: readonly string[] = [
	"the",
	"and",
	"of",
	"with",
	"this",
	"that",
	"you",
	"your",
	"are",
	"be",
	"can",
	"will",
	"from",
	"by",
	"or",
	"not",
	"which",
	"have",
	"has",
	"our",
	"their",
	"they",
	"how",
	"what",
	"when",
	"also",
	"it",
	"if",
	"we",
];

/**
 * The scripts a README may be written in other than Latin, by the name a reviewer would say, as a
 * Unicode script property. A letter in none of them is counted as Latin or unknown.
 */
export const otherScripts: readonly { name: string; script: string }[] = [
	{ name: "Chinese", script: "Han" },
	{ name: "Japanese", script: "Hiragana" },
	{ name: "Japanese", script: "Katakana" },
	{ name: "Korean", script: "Hangul" },
	{
		name: "Cyrillic (Russian, Bulgarian, Ukrainian and others)",
		script: "Cyrillic",
	},
	{ name: "Arabic", script: "Arabic" },
	{ name: "Hebrew", script: "Hebrew" },
	{ name: "Greek", script: "Greek" },
	{ name: "Thai", script: "Thai" },
	{ name: "Devanagari (Hindi and others)", script: "Devanagari" },
	{ name: "Bengali", script: "Bengali" },
];
