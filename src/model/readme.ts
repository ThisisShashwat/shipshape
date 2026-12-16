/** What a heading says its section is about. The word lists are in the catalogue. */
export type SectionKind =
	| "what"
	| "setup"
	| "run"
	| "tech"
	| "credits"
	| "build"
	| "controls";

/** Things a README can mention that some rule looks for. The word lists are in the catalogue. */
export type MentionKind =
	| "controls"
	| "sideload"
	/** Steps for opening an unsigned app: Gatekeeper, SmartScreen, `chmod +x`. */
	| "unsigned"
	| "flashing"
	| "demoLogin"
	| "emulator"
	/** Settings a person has to supply: `.env`, an API key, a token, a secret key. */
	| "env"
	/** The README says the work builds on someone else's: "based on", "forked from". */
	| "origin";

export type ReadmeHeading = { level: number; text: string };

/** A heading and everything under it up to the next heading of the same or a higher level. */
export type ReadmeSection = {
	heading: string;
	level: number;
	kinds: SectionKind[];
	/** Words of prose, subsections included. */
	words: number;
	codeBlocks: number;
	/** Items of numbered lists, subsections included. */
	numberedItems: number;
	/** Items of bulleted lists, subsections included. */
	bulletItems: number;
	/** Rows of tables, header rows included, subsections included. */
	tableRows: number;
	/** Paragraphs that say two kinds of thing to do with files to install the project ("download the zip, then copy the folder into libraries"), subsections included. */
	installSentences: number;
	/** Paragraphs and list items with a sentence that says to install through the community store (HACS, the Marketplace), subsections included. */
	storeInstalls: number;
	/** The first list item that says to start the project ("Install X and start it"), subsections included; absent when none does. */
	startStep?: string;
};

export type ReadmeImage = {
	/** As written in the README. */
	src: string;
	alt: string;
	/** A build, coverage or version badge: not a picture of the project. */
	badge: boolean;
	/** Written as an `<img>` tag rather than Markdown. */
	html: boolean;
	/** The path inside the repository, for a relative source only (no `./`, query or fragment). */
	localPath?: string;
};

export type ReadmeLink = {
	url: string;
	/** The words of the link; empty for a link around an image. */
	text: string;
	/** The address itself is the text, as in a pasted URL or `<https://...>`. */
	bare: boolean;
	/** The nearest heading above the link, if any. */
	section?: string;
};

export type ReadmeCodeBlock = {
	lang?: string;
	text: string;
	/** The heading the block sits under, if any. */
	section?: string;
};

/** How much of a README is the unchanged text of one starter project. */
export type TemplateMatch = {
	id: string;
	name: string;
	/** Share of the README's words that are the starter's own text, from 0 to 1. */
	overlap: number;
	/** Matched starter lines of five words or more: sentences, not just shared headings. */
	distinctiveLines: number;
	/** Words of prose the README has that are not starter text. */
	ownProseWords: number;
};

/**
 * How a README presents something it names: `required` (it says so), `optional` (optional, or not
 * needed), `listed` (one of the kinds of thing the project handles, not something it uses) or
 * `mentioned` (named without saying which). An `optional` or `listed` term says nothing about what
 * the project needs.
 */
export type Stance = "required" | "optional" | "listed" | "mentioned";

/** A term a README names and how it presents it. */
export type StatedTerm = { term: string; stance: Stance };

/** Commands written in running text rather than in a code block: inline code, quoted commands, list items that are only a command. */
export type InlineCommands = { setup: string[]; run: string[] };

/** A guess at the language of a README's prose: `english` is false only when it is clearly another language. */
export type ReadmeLanguage = {
	english: boolean;
	/** Words of prose read (a Chinese or Japanese character counts as one). */
	words: number;
	/** The share of those words that are common English words, from 0 to 1. */
	englishShare: number;
	/** The script most of the letters are in, when it is not Latin. */
	script?: string;
};

export type ReadmeSummary = {
	/** The first top-level heading. */
	title?: string;
	headings: ReadmeHeading[];
	/** A sentence written as the heading right under the title (`### A website that lists all events.`): a tagline in the place a subtitle goes. */
	tagline?: string;
	/** The first paragraph of real prose: not a badge row, an image or a line of links. */
	firstParagraph?: string;
	firstParagraphWords: number;
	/** The words of the longest of the first three paragraphs of the opening, which is what comes after the title and before the first section heading: a short line such as "Try it live: link" may come first. */
	openingParagraphWords: number;
	/** Words of prose: paragraphs, list items and tables, without headings, badges, link-only lines and code. */
	proseWords: number;
	listItems: number;
	sections: ReadmeSection[];
	codeBlocks: ReadmeCodeBlock[];
	/** Lines of code blocks that start the project (`npm start`, `python app.py`, `docker run ...`). */
	runCommands: string[];
	/** Commands written in running text, apart from the code blocks above. */
	inlineCommands: InlineCommands;
	images: ReadmeImage[];
	links: ReadmeLink[];
	/** The terms found, by kind (an empty list means none). */
	mentions: Record<MentionKind, string[]>;
	/** The settings and keys of `mentions.env`, each with how the README presents it. */
	settings: StatedTerm[];
	/** The closest starter template, when the README shares real lines with one. */
	template?: TemplateMatch;
	/** What language the prose looks to be in. */
	language: ReadmeLanguage;
};
