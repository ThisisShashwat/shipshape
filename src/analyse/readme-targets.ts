import type { Nodes, Root } from "mdast";
import { toString as nodeText } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { badgeHosts, badgePath, buttonAlt } from "../catalogue/readme-words.ts";
import type { ReadmeImage, ReadmeLink } from "../model/readme.ts";
import { type HtmlLink, readHtml } from "./readme-html.ts";
import { normalise } from "./words.ts";

const plain = { includeImageAlt: false, includeHtml: false };
const hasScheme = /^[a-z][a-z0-9+.-]*:/i;

function parsePath(src: string): { host: string; path: string } | undefined {
	try {
		const url = new URL(src, "https://relative.invalid/");
		return { host: url.hostname, path: url.pathname };
	} catch {
		return undefined;
	}
}

/** The file formats of a photo or a render: a status badge is a vector file, or is made by a service. */
const pictureFile = /\.(png|jpe?g|gif|webp|avif)$/i;

/**
 * A status badge by its address: a badge host, or a `badge` word in the path. A photo of the
 * repository itself (`assets/cyber_badge_pcb.png` in the README of a conference badge) is the
 * project's own picture, so only the folders of its path are looked at for the word.
 */
export function isBadge(src: string): boolean {
	const parsed = parsePath(src);
	if (!parsed) return false;
	const onBadgeHost = badgeHosts.some(
		(host) => parsed.host === host || parsed.host.endsWith(`.${host}`),
	);
	const ownPhoto =
		localPathOf(src) !== undefined && pictureFile.test(parsed.path);
	const path = ownPhoto
		? parsed.path.slice(0, parsed.path.lastIndexOf("/") + 1)
		: parsed.path;
	return onBadgeHost || badgePath.test(path);
}

/**
 * The path inside the repository of a relative image source: no `./`, no query or fragment, and a
 * leading `/` (GitHub reads it from the repository root) removed. Nothing for an address with a
 * scheme, a `//` host, a `data:` URI or a bare fragment.
 */
export function localPathOf(src: string): string | undefined {
	if (hasScheme.test(src) || src.startsWith("//") || src.startsWith("#")) {
		return undefined;
	}
	const path = src.split(/[?#]/)[0] ?? "";
	let decoded = path;
	try {
		decoded = decodeURI(path);
	} catch {
		// keep the path as written
	}
	const cleaned = decoded.replace(/^(?:\.\/|\/)+/, "");
	return cleaned === "" ? undefined : cleaned;
}

function image(src: string, alt: string, html: boolean): ReadmeImage {
	const found: ReadmeImage = {
		src,
		alt,
		badge: isBadge(src) || buttonAlt.test(alt),
		html,
	};
	const localPath = localPathOf(src);
	return localPath === undefined ? found : { ...found, localPath };
}

/** The address is the link's own text: a pasted URL, `<https://...>`, `www...` or an email address. */
function isBare(text: string, url: string): boolean {
	const written = normalise(text);
	return (
		written !== "" &&
		[url, url.replace(/^https?:\/\//, ""), url.replace(/^mailto:/, "")].some(
			(form) => normalise(form) === written,
		)
	);
}

function link(url: string, text: string, section?: string): ReadmeLink {
	const found: ReadmeLink = { url, text, bare: isBare(text, url) };
	return section === undefined ? found : { ...found, section };
}

/** The text after an inline `<a href>` tag, up to the next inline HTML tag (its closing tag). */
function textAfter(
	parent: { children: readonly Nodes[] } | undefined,
	index: number | undefined,
): string {
	if (!parent || index === undefined) return "";
	let text = "";
	for (const sibling of parent.children.slice(index + 1)) {
		if (sibling.type === "html") break;
		text += nodeText(sibling, plain);
	}
	return text.replace(/\s+/g, " ").trim();
}

/** The links of an HTML node. The last one of an opening tag with no closing tag borrows the text that follows. */
function htmlLinks(
	found: readonly HtmlLink[],
	open: boolean,
	parent: { children: readonly Nodes[] } | undefined,
	index: number | undefined,
	section: string | undefined,
): ReadmeLink[] {
	return found.map((item, position) => {
		const last = position === found.length - 1;
		const text =
			item.text === "" && open && last ? textAfter(parent, index) : item.text;
		return link(item.url, text, section);
	});
}

/** The text of a heading as the README's blocks hold it: one line, trimmed. */
const headingText = (node: Parameters<typeof nodeText>[0]): string =>
	nodeText(node, plain).replace(/\s+/g, " ").trim();

/**
 * Every image and link in a parsed README, in document order, from Markdown and from HTML. A link
 * says which heading it sits under (the nearest one above it, in Markdown or HTML).
 */
export function readTargets(tree: Root): {
	images: ReadmeImage[];
	links: ReadmeLink[];
} {
	const definitions = new Map<string, string>();
	visit(tree, "definition", (node) => {
		definitions.set(node.identifier, node.url);
	});
	const images: ReadmeImage[] = [];
	const links: ReadmeLink[] = [];
	let section: string | undefined;
	visit(tree, (node, index, parent) => {
		switch (node.type) {
			case "heading": {
				const text = headingText(node);
				if (text !== "") section = text;
				break;
			}
			case "image":
				images.push(image(node.url, node.alt ?? "", false));
				break;
			case "imageReference": {
				const src = definitions.get(node.identifier);
				if (src) images.push(image(src, node.alt ?? "", false));
				break;
			}
			case "link":
				links.push(link(node.url, nodeText(node, plain).trim(), section));
				break;
			case "linkReference": {
				const url = definitions.get(node.identifier);
				if (url) links.push(link(url, nodeText(node, plain).trim(), section));
				break;
			}
			case "html": {
				const read = readHtml(node.value);
				for (const found of read.images) {
					images.push(image(found.src, found.alt, true));
				}
				for (const piece of read.pieces) {
					if (piece.kind === "heading" && piece.text !== "") {
						section = piece.text;
					}
				}
				// An embedded video is a link to a demo, said in the one word it has.
				for (const src of read.videos) links.push(link(src, "video", section));
				links.push(
					...htmlLinks(
						read.links,
						!/<\/a\s*>/i.test(node.value),
						parent ?? undefined,
						index ?? undefined,
						section,
					),
				);
				break;
			}
			default:
				break;
		}
	});
	return { images, links };
}
