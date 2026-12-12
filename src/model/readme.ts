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
	/** Settings a person has to supply: `.env`, an API key, a token, a secret. */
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

export type ReadmeSummary = {
	/** The first top-level heading. */
	title?: string;
	headings: ReadmeHeading[];
	/** The first paragraph of real prose: not a badge row, an image or a line of links. */
	firstParagraph?: string;
	firstParagraphWords: number;
	/** Words of prose: paragraphs, list items and tables, without headings, badges, link-only lines and code. */
	proseWords: number;
	listItems: number;
	sections: ReadmeSection[];
	codeBlocks: ReadmeCodeBlock[];
	/** Lines of code blocks that start the project (`npm start`, `python app.py`, `docker run ...`). */
	runCommands: string[];
	images: ReadmeImage[];
	links: ReadmeLink[];
	/** The terms found, by kind (an empty list means none). */
	mentions: Record<MentionKind, string[]>;
	/** The closest starter template, when the README shares real lines with one. */
	template?: TemplateMatch;
};
