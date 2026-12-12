import type { Why } from "./fact.ts";

/** Response headers, with lower-case names. */
export type HeaderMap = Record<string, string>;

/** Milliseconds: until the first response arrived (headers), and until everything was read. */
export type Timing = { firstByteMs: number; totalMs: number };

/** One hop of a redirect chain: the address that answered with a redirect, and its status. */
export type Redirect = { url: string; status: number };

/**
 * What asking the Playable URL for its page showed. An HTTP error status is an answer, not a failure
 * to read: the rules decide what a 404 means. A site that could not be reached at all (DNS, a refused
 * connection, a timeout) is not a `ProbeFacts` but an unavailable fact with its `Why`.
 */
export type ProbeFacts =
	| {
			readable: true;
			/** The address that finally answered, after redirects. */
			url: string;
			status: number;
			contentType?: string;
			redirects: Redirect[];
			timing: Timing;
			/** A few response headers, lower case: the ones that say who answered (`server`, `cf-mitigated`, ...). */
			headers: HeaderMap;
	  }
	/**
	 * A browser's opaque answer: the site answered, but the browser may not read what it said, so no
	 * status is known (a 404 page answers too). `timing` is rough: it includes the person's own network.
	 */
	| { readable: false; why: Why; timing?: Timing };

/** The raw answer of the Playable URL's page: what `getPage` reads, before `summarisePage` looks into it. */
export type PageText = {
	/** The address that finally answered. */
	url: string;
	status: number;
	contentType?: string;
	/** The same few response headers a probe keeps. */
	headers: HeaderMap;
	body: string;
	/** The body was longer than the size cap and was cut. */
	truncated: boolean;
};

/** A link on the page: where it points (made absolute) and the words on it. */
export type PageLink = { href: string; text: string };

/** A form on the page, and what it asks for. */
export type PageForm = {
	/** Absolute, when the form has an `action`. */
	action?: string;
	method: string;
	/** The `type` of each `<input>` (`text`, `password`, `email`, ...), in order; `<textarea>` and `<select>` count as their tag name. */
	fields: string[];
};

/** What an itch.io game page offers, from its markup: a browser version, downloads by platform, and the game's own description. */
export type ItchFacts = {
	browserPlay: boolean;
	platforms: ("windows" | "linux" | "macos" | "android")[];
	/** The visible text of the game's description box, whitespace collapsed, cut at `pageLimits.itchDescriptionCharacters`; empty when the page has none. */
	description: string;
};

/**
 * The Playable URL's page, read: what a reviewer sees first, in a form the rules can search. A page
 * that answered with an error status (4xx, 5xx) is not one: it is an unavailable fact with the status
 * as the reason, or the reason `bot-protection` when it was a challenge page.
 */
export type PageFacts = {
	/** The address that finally answered. */
	url: string;
	status: number;
	contentType?: string;
	/** False when the answer is not HTML (an image, a download, JSON): the lists below are then empty. */
	html: boolean;
	/** The body was longer than the size cap and only the start was read. */
	truncated: boolean;
	title?: string;
	/** The first links of the page, at most `pageLimits.links`. */
	links: PageLink[];
	/** The `src` of each `<iframe>`, absolute, at most `pageLimits.iframes`. */
	iframes: string[];
	forms: PageForm[];
	passwordFields: number;
	/** The visible text, whitespace collapsed, cut at `pageLimits.textCharacters`. */
	text: string;
	/** Signs in the page that a bot-protection or sign-in wall answered instead of the site. */
	protection: string[];
	/** Only for a page on itch.io. */
	itch?: ItchFacts;
};

/** How much of a page is kept: the rest is read and dropped. */
export const pageLimits = {
	links: 100,
	iframes: 10,
	forms: 10,
	textCharacters: 2000,
	itchDescriptionCharacters: 4000,
} as const;
