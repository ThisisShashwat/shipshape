import { pagesRead } from "../catalogue/thresholds.ts";
import type { TreeFacts } from "../model/github.ts";
import { isIgnoredPath } from "./tree.ts";

/** What a program may rule out of the HTML pages of a project. */
export type PageFeature = "css" | "javascript";

/** One way a page holds a feature, and how many times. */
export type PageUse = { what: string; count: number };

const isPage = (path: string): boolean => /\.html?$/i.test(path);

const depth = (path: string): number => path.split("/").length;

/**
 * The HTML pages of a repository: every `.html` or `.htm` file that is not under a folder of other
 * people's code, the ones nearest the top first (the home page before a page in a folder), then by
 * name. `read` is the first `pagesRead` of them; `total` counts them all, so a report can say how
 * many were not looked at.
 */
export function pagesToRead(tree: TreeFacts): {
	read: string[];
	total: number;
} {
	const pages = tree.entries
		.filter(
			(entry) =>
				entry.type === "blob" &&
				isPage(entry.path) &&
				!isIgnoredPath(entry.path),
		)
		.map((entry) => entry.path)
		.sort((a, b) => depth(a) - depth(b) || a.localeCompare(b));
	return { read: pages.slice(0, pagesRead), total: pages.length };
}

const comments = /<!--[\s\S]*?-->/g;

/** The `type` of a script tag's attributes, lower case; undefined when it has none. */
function scriptType(attributes: string): string | undefined {
	const found = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(
		attributes,
	);
	const value = found?.[1] ?? found?.[2] ?? found?.[3];
	return value?.trim().toLowerCase();
}

/** A script tag with no type, or a type of JavaScript (a module, or a JSX or Babel script), runs code; a JSON, import map or template block does not. */
function runsCode(attributes: string): boolean {
	const type = scriptType(attributes);
	return (
		type === undefined ||
		type === "" ||
		type === "module" ||
		/^(?:application|text)\/(?:x-)?(?:java|ecma)script$/.test(type) ||
		/^text\/(?:babel|jsx)$/.test(type)
	);
}

function count(text: string, pattern: RegExp): number {
	return (text.match(pattern) ?? []).length;
}

/** The CSS a page writes itself, as opposed to a file it links to. */
const ownCssUses = (text: string): PageUse[] => [
	{ what: "style element", count: count(text, /<style[\s>]/gi) },
	{
		what: "style attribute",
		count: count(text, /<[a-z][^<>]*?\sstyle\s*=\s*["']/gi),
	},
];

const cssUses = (text: string): PageUse[] => [
	...ownCssUses(text),
	{
		what: "stylesheet link",
		count: count(
			text,
			/<link\b[^<>]*?\brel\s*=\s*["']?[^"'<>]*\bstylesheet\b/gi,
		),
	},
];

const javascriptUses = (text: string): PageUse[] => [
	{
		what: "script element",
		count: [...text.matchAll(/<script\b([^<>]*)>/gi)].filter((tag) =>
			runsCode(tag[1] ?? ""),
		).length,
	},
	{
		what: "event handler attribute",
		count: count(text, /<[a-z][^<>]*?\son[a-z]{3,}\s*=\s*["']/gi),
	},
	{
		what: "javascript: link",
		count: count(
			text,
			/\b(?:href|src|action|formaction)\s*=\s*["']\s*javascript:/gi,
		),
	},
];

/**
 * How a page holds a feature, with comments left out: a CSS page has a style element, a style
 * attribute or a link to a stylesheet; a JavaScript page has a script element that runs code, an
 * event handler attribute (`onclick`) or a `javascript:` link. Only the ways that occur are listed.
 */
export function pageUses(html: string, feature: PageFeature): PageUse[] {
	const text = html.replace(comments, "");
	const uses = feature === "css" ? cssUses(text) : javascriptUses(text);
	return uses.filter((use) => use.count > 0);
}

/** The attributes of a link tag, up to its closing `>` (a `>` inside a quoted value does not end it: an icon written as a `data:` address has tags in its value). */
const linkTags = /<link\b((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;

/** Whether a link tag's `rel` has the word `icon` (also in `shortcut icon`); `apple-touch-icon` and `mask-icon` are other words. */
function relIsIcon(attributes: string): boolean {
	const found = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(
		attributes,
	);
	const value = found?.[1] ?? found?.[2] ?? found?.[3] ?? "";
	return value.toLowerCase().split(/\s+/).includes("icon");
}

/**
 * The favicons a page links, comments left out: a link tag with `rel="icon"`, whether its address is
 * a file, another site's or a `data:` address (an emoji or an inline picture, which is no file).
 */
export function pageIconLinks(html: string): PageUse[] {
	const text = html.replace(comments, "");
	const count = [...text.matchAll(linkTags)].filter((tag) =>
		relIsIcon(tag[1] ?? ""),
	).length;
	return count > 0 ? [{ what: "icon link", count }] : [];
}

/**
 * The CSS a page holds of its own, comments left out: a style element or a style attribute. A link
 * to a stylesheet is not counted, since the file it names is either one the repository holds (a
 * `.css` file, which a rule about files finds) or somebody else's, a CDN's, that the maker did not write.
 */
export function pageOwnCss(html: string): PageUse[] {
	return ownCssUses(html.replace(comments, "")).filter((use) => use.count > 0);
}
