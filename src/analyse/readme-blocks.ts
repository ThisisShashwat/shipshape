import type { Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import { toString as nodeText } from "mdast-util-to-string";
import { readmeThresholds } from "../catalogue/thresholds.ts";
import { findInlineCommands } from "./readme-commands.ts";
import { readHtml } from "./readme-html.ts";
import { countWords, normalise } from "./words.ts";

/** Where prose sits: in a paragraph of its own, in a list item, or in a table. */
export type ProseForm = "paragraph" | "list" | "table";

/** What a README is made of, flattened in document order. */
export type Block =
	/** `html` marks a heading written as `<h1>` to `<h6>`: a centred logo block holds a title and a subtitle that way. */
	| { kind: "heading"; level: number; text: string; html?: true }
	/** A paragraph, table row or run of HTML text that is prose: it has words and is not only links. */
	| {
			kind: "prose";
			text: string;
			words: number;
			form: ProseForm;
			/** The text without the words of its links, which are names and titles, not running prose. */
			unlinked: string;
	  }
	/** The start of a list item, ahead of the item's own paragraphs. */
	| { kind: "item"; ordered: boolean }
	| { kind: "code"; lang?: string; text: string };

const plain = { includeImageAlt: false, includeHtml: false };

function textOf(node: Parameters<typeof nodeText>[0]): string {
	return nodeText(node, plain).replace(/\s+/g, " ").trim();
}

function isLink(node: PhrasingContent): boolean {
	return node.type === "link" || node.type === "linkReference";
}

const navigationWords = 8;

/**
 * A paragraph that is only links, such as a row of `[Demo](..) | [Docs](..)`, or a short line of
 * links with one word beside them, such as a language switcher (`**English** | [中文](..)`).
 */
function isLinkLine(paragraph: Paragraph): boolean {
	if (!paragraph.children.some(isLink)) return false;
	const outside = paragraph.children
		.filter((child) => !isLink(child))
		.map(textOf)
		.join(" ");
	const outsideWords = countWords(outside);
	return (
		normalise(outside) === "" ||
		(outsideWords <= 1 && countWords(textOf(paragraph)) <= navigationWords)
	);
}

function proseBlock(text: string, form: ProseForm, unlinked = text): Block[] {
	const words = countWords(text);
	return words > 0 ? [{ kind: "prose", text, words, form, unlinked }] : [];
}

function unlinkedText(node: Paragraph | PhrasingContent): string {
	if (isLink(node as PhrasingContent)) return "";
	if ("children" in node) return node.children.map(unlinkedText).join("");
	return nodeText(node, plain);
}

/**
 * The code spans of a paragraph that is nothing but code spans: a command on a line of its own,
 * written between single backticks instead of in a fenced block. Undefined for any other paragraph.
 */
function codeSpansOnly(paragraph: Paragraph): string[] | undefined {
	const parts = paragraph.children.filter(
		(child) =>
			child.type !== "break" &&
			!(child.type === "text" && child.value.trim() === ""),
	);
	return parts.length > 0 && parts.every((part) => part.type === "inlineCode")
		? parts.map((part) => part.value)
		: undefined;
}

/** Such a paragraph is a code block by another name when what it holds is a command that sets up or starts a project. */
function commandBlock(paragraph: Paragraph): Block[] {
	const spans = codeSpansOnly(paragraph);
	if (spans === undefined) return [];
	const found = findInlineCommands(
		spans.flatMap((span) => span.split(/\r?\n/)),
	);
	return found.setup.length + found.run.length > 0
		? [{ kind: "code", text: spans.join("\n") }]
		: [];
}

function paragraphBlocks(paragraph: Paragraph, inList: boolean): Block[] {
	if (isLinkLine(paragraph)) return [];
	const asCode = inList ? [] : commandBlock(paragraph);
	if (asCode.length > 0) return asCode;
	const unlinked = unlinkedText(paragraph).replace(/\s+/g, " ").trim();
	return proseBlock(textOf(paragraph), inList ? "list" : "paragraph", unlinked);
}

/**
 * A row of an HTML table that is too short to say what a project is (`Documentation`, `Build status`,
 * which sit beside a badge) is a label, as a Markdown table's row is: not a paragraph that could be
 * taken for the opening. A cell with a sentence of its own (a logo beside the description) still is one.
 */
function isLabelRow(piece: { text: string; inTable?: true }): boolean {
	return (
		piece.inTable === true &&
		countWords(piece.text) < readmeThresholds.whatWords
	);
}

function htmlBlocks(html: string, inList: boolean): Block[] {
	return readHtml(html).pieces.flatMap((piece): Block[] => {
		if (piece.kind === "heading") {
			return [
				{ kind: "heading", level: piece.level, text: piece.text, html: true },
			];
		}
		const form = isLabelRow(piece) ? "table" : inList ? "list" : "paragraph";
		return proseBlock(piece.text, form);
	});
}

function blocksOf(node: RootContent, inList: boolean): Block[] {
	switch (node.type) {
		case "heading": {
			const text = textOf(node);
			return text === "" ? [] : [{ kind: "heading", level: node.depth, text }];
		}
		case "paragraph":
			return paragraphBlocks(node, inList);
		case "code":
			return [{ kind: "code", lang: node.lang ?? undefined, text: node.value }];
		case "table":
			return node.children.flatMap((row) =>
				proseBlock(row.children.map(textOf).join(" "), "table"),
			);
		case "list":
			return node.children.flatMap((item) => [
				{ kind: "item", ordered: node.ordered === true } as const,
				...item.children.flatMap((child) => blocksOf(child, true)),
			]);
		case "blockquote":
		case "footnoteDefinition":
			return node.children.flatMap((child) => blocksOf(child, inList));
		case "html":
			return htmlBlocks(node.value, inList);
		default:
			return [];
	}
}

/** The headings, prose, list items and code of a parsed README, in order. */
export function readBlocks(tree: Root): Block[] {
	return tree.children.flatMap((node) => blocksOf(node, false));
}
