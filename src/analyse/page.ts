import { Parser } from "htmlparser2";
import {
	itchBrowserPlayClasses,
	itchDescriptionClass,
	itchPlatformClasses,
} from "../catalogue/itch.ts";
import {
	type ItchFacts,
	type PageForm,
	type PageLink,
	type PageText,
	pageLimits,
} from "../model/playable.ts";
import { protectionInHeaders, protectionSigns } from "./protection.ts";

/** What `summarisePage` finds: the part of `PageFacts` that comes from the HTML. */
export type PageSummary = {
	html: boolean;
	title?: string;
	links: PageLink[];
	iframes: string[];
	forms: PageForm[];
	passwordFields: number;
	text: string;
	protection: string[];
	itch?: ItchFacts;
};

function emptySummary(html: boolean): PageSummary {
	return {
		html,
		links: [],
		iframes: [],
		forms: [],
		passwordFields: 0,
		text: "",
		protection: [],
	};
}

/** A browser shows no text for these, so neither does a reader. */
const hiddenTags = new Set([
	"head",
	"script",
	"style",
	"noscript",
	"template",
	"svg",
]);
/** An input the visitor does not fill in. */
const quietInputs = new Set(["hidden", "submit", "button", "image", "reset"]);
const textBreaks = new Set([
	"p",
	"div",
	"li",
	"br",
	"tr",
	"section",
	"article",
	"header",
	"footer",
	"nav",
	"main",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"form",
	"label",
	"button",
]);
const longestTitle = 200;

function collapse(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

/** An address as an absolute web link, or nothing for `javascript:`, `mailto:`, `#top` and the like. */
function absolute(href: string | undefined, base: string): string | undefined {
	if (href === undefined || href.trim() === "" || href.trim().startsWith("#")) {
		return undefined;
	}
	try {
		const url = new URL(href.trim(), base);
		return url.protocol === "http:" || url.protocol === "https:"
			? url.href
			: undefined;
	} catch {
		return undefined;
	}
}

/** A page on itch.io, whose game pages carry the markers the itch rules read. */
export function isItch(address: string): boolean {
	try {
		return new URL(address).hostname.toLowerCase().endsWith(".itch.io");
	} catch {
		return false;
	}
}

/** Does the answer look like an HTML page: by its content type, or when it names none, by its first bytes. */
function looksLikeHtml(page: PageText): boolean {
	if (page.contentType !== undefined) {
		return /html/i.test(page.contentType);
	}
	return /<\s*(?:!doctype\s+html|html|head|body)\b/i.test(
		page.body.slice(0, 1000),
	);
}

/**
 * Read a page the way a visitor would meet it: its title, the links and frames on it, its forms and
 * password fields, the visible text, and signs that a bot-protection page answered. Pure: the HTML
 * comes from `getPage`. An answer that is not HTML (an image, a download, JSON) has none of this.
 */
export function summarisePage(page: PageText): PageSummary {
	if (!looksLikeHtml(page)) {
		return {
			...emptySummary(false),
			protection: protectionInHeaders(page.headers),
		};
	}
	const summary = emptySummary(true);
	let title = "";
	let inTitle = false;
	let titleSeen = false;
	let hidden = 0;
	let form: PageForm | undefined;
	let link: PageLink | undefined;
	let text = "";
	let browserPlay = false;
	const platforms = new Set<ItchFacts["platforms"][number]>();
	/** Elements open inside the game's description box, counting the box itself; 0 outside it. */
	let descriptionDepth = 0;
	let description = "";

	/** Visible text goes to the page's text, and to the description when the reader is inside that box. */
	const write = (chunk: string) => {
		text += chunk;
		if (descriptionDepth > 0) description += chunk;
	};

	const parser = new Parser({
		onopentag(name, attributes) {
			if (descriptionDepth > 0) descriptionDepth += 1;
			for (const className of (attributes.class ?? "").split(/\s+/)) {
				if (itchBrowserPlayClasses.includes(className)) browserPlay = true;
				if (className === itchDescriptionClass && descriptionDepth === 0) {
					descriptionDepth = 1;
				}
				const platform = itchPlatformClasses[className];
				if (platform !== undefined) platforms.add(platform);
			}
			if (name === "title" && !titleSeen) {
				inTitle = true;
				titleSeen = true;
			}
			if (hiddenTags.has(name)) hidden += 1;
			if (textBreaks.has(name)) write(" ");
			if (name === "a") {
				const href = absolute(attributes.href, page.url);
				if (href !== undefined && summary.links.length < pageLimits.links) {
					link = { href, text: "" };
					summary.links.push(link);
				}
			} else if (name === "iframe") {
				const src = absolute(attributes.src, page.url);
				if (src !== undefined && summary.iframes.length < pageLimits.iframes) {
					summary.iframes.push(src);
				}
			} else if (name === "form") {
				form = {
					method: (attributes.method ?? "get").toLowerCase(),
					fields: [],
				};
				const action = absolute(attributes.action, page.url);
				if (action !== undefined) form.action = action;
				if (summary.forms.length < pageLimits.forms) summary.forms.push(form);
			} else if (name === "input") {
				const type = (attributes.type ?? "text").toLowerCase();
				if (type === "password") summary.passwordFields += 1;
				if (!quietInputs.has(type)) form?.fields.push(type);
			} else if (name === "textarea" || name === "select") {
				form?.fields.push(name);
			}
		},
		ontext(data) {
			if (inTitle) title += data;
			if (hidden > 0) return;
			write(data);
			if (link) link.text += data;
		},
		onclosetag(name) {
			if (name === "title") inTitle = false;
			if (hiddenTags.has(name)) hidden = Math.max(0, hidden - 1);
			if (textBreaks.has(name)) write(" ");
			if (descriptionDepth > 0) descriptionDepth -= 1;
			if (name === "a" && link) {
				link.text = collapse(link.text);
				link = undefined;
			}
			if (name === "form") form = undefined;
		},
	});
	parser.write(page.body);
	parser.end();

	const clean = collapse(title);
	if (clean !== "") summary.title = clean.slice(0, longestTitle);
	summary.text = collapse(text).slice(0, pageLimits.textCharacters);
	summary.protection = protectionSigns(page.headers, summary.title);
	if (isItch(page.url)) {
		summary.itch = {
			browserPlay,
			platforms: [...platforms],
			description: collapse(description).slice(
				0,
				pageLimits.itchDescriptionCharacters,
			),
		};
	}
	return summary;
}
