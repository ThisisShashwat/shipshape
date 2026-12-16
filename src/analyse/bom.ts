import { dsvFormat } from "d3-dsv";
import type { List, Root, RootContent, Table } from "mdast";
import { toString as nodeText } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import {
	type BomColumn,
	bomColumnKinds,
	bomColumnWords,
	bomDesignatorWords,
	bomHeadingExclusions,
	bomHeadings,
	bomShopWords,
	genericParts,
	ownPartNames,
	vagueModifiers,
} from "../catalogue/bom-words.ts";
import { parseReadme } from "./readme-parse.ts";
import { containsPhrase, normalise } from "./words.ts";

/** One line of a bill of materials: the words in its name columns (a table can name a part in more than one). */
export type BomEntry = { label: string; names: string[] };

export type BomDetail = "quantity" | "price" | "link";

export type Bom = {
	format: "table" | "list";
	entries: BomEntry[];
	/** Whether every line gives a quantity, a price and a place to buy: a table says it by its columns, a list line by line. */
	details: Record<BomDetail, boolean>;
	/** False for a table in which no column is named like a part (name, item, part, component, description, value, designation, comment, MPN). */
	nameColumn: boolean;
};

const noDetails = { quantity: false, price: false, link: false };

const clean = (text: string): string => text.replace(/\s+/g, " ").trim();

// A table

function columnOf(header: string): BomColumn | undefined {
	const text = normalise(header);
	return bomColumnKinds.find((kind) =>
		bomColumnWords[kind].some((word) => containsPhrase(text, word)),
	);
}

/** Whether some header of the table says it by one of `words`, whatever kind of column it is. */
const hasHeaderWith = (
	headers: readonly string[],
	words: readonly string[],
): boolean =>
	headers.some((header) =>
		words.some((word) => containsPhrase(normalise(header), word)),
	);

/** How many rows from the top may come before the header: a title, a note. */
const headerSearchRows = 5;

const namesParts = (row: string[]): boolean =>
	row.some((cell) => columnOf(cell) === "name");

/** Whether one of the first few rows is a header with a column named like a part: the table can be read. */
export const hasPartNameHeader = (rows: string[][]): boolean =>
	rows.slice(0, headerSearchRows).some(namesParts);

/** A table as rows of cells, the header among the first few. A table with no header that names the parts has no readable entries. */
function bomFromRows(rows: string[][]): Bom {
	const at = rows.slice(0, headerSearchRows).findIndex(namesParts);
	if (at < 0) {
		return {
			format: "table",
			entries: [],
			details: noDetails,
			nameColumn: false,
		};
	}
	const headers = rows[at] ?? [];
	const kinds = headers.map(columnOf);
	const entries = rows.slice(at + 1).flatMap((row): BomEntry[] => {
		const names = row
			.filter((_, index) => kinds[index] === "name")
			.map(clean)
			.filter(Boolean);
		return names.length > 0 ? [{ label: names.join(" / "), names }] : [];
	});
	return {
		format: "table",
		entries,
		details: {
			quantity:
				kinds.includes("quantity") ||
				hasHeaderWith(headers, bomDesignatorWords),
			price: kinds.includes("price"),
			link: kinds.includes("link") || hasHeaderWith(headers, bomShopWords),
		},
		nameColumn: true,
	};
}

// A list

const quantityPattern =
	/^\s*\d+\s*[x×]?\s+\S|[x×]\s?\d+\b|\(\s*\d+\s*\)|qty:?\s*\d+|\d+\s*(pcs|pieces)\b/i;
const pricePattern =
	/[$€£₹]\s?\d|\d\s?(usd|eur|inr|gbp)\b|\b(usd|eur|inr|gbp)\s?\d/i;

type Line = { text: string; linked: boolean };

function bomFromLines(lines: readonly Line[]): Bom {
	const every = (has: (line: Line) => boolean) =>
		lines.length > 0 && lines.every(has);
	return {
		format: "list",
		entries: lines.map((line) => ({ label: line.text, names: [line.text] })),
		details: {
			quantity: every((line) => quantityPattern.test(line.text)),
			price: every((line) => pricePattern.test(line.text)),
			link: every((line) => line.linked),
		},
		nameColumn: true,
	};
}

function hasLink(node: RootContent | Root): boolean {
	let found = false;
	visit(node, "link", () => {
		found = true;
	});
	return found;
}

function linesOfList(list: List): Line[] {
	return list.children
		.map((item) => ({
			text: clean(
				item.children
					.filter((child) => child.type === "paragraph")
					.map((paragraph) => nodeText(paragraph))
					.join(" "),
			),
			linked: hasLink(item),
		}))
		.filter((line) => line.text !== "");
}

const rowsOfTable = (table: Table): string[][] =>
	table.children.map((row) =>
		row.children.map((cell) => clean(nodeText(cell))),
	);

// Markdown

/** The first table among some nodes, or else the first list. */
function holderIn(nodes: readonly RootContent[]): Table | List | undefined {
	return (
		nodes.find((node): node is Table => node.type === "table") ??
		nodes.find((node): node is List => node.type === "list")
	);
}

const bomOfHolder = (holder: Table | List): Bom =>
	holder.type === "table"
		? bomFromRows(rowsOfTable(holder))
		: bomFromLines(linesOfList(holder));

/** The first table, or else the first list, of a Markdown file. */
function bomInMarkdown(markdown: string): Bom | undefined {
	const holder = holderIn(parseReadme(markdown).children);
	return holder ? bomOfHolder(holder) : undefined;
}

function isBomHeading(node: RootContent): boolean {
	if (node.type !== "heading") return false;
	const text = normalise(nodeText(node));
	return (
		!bomHeadingExclusions.some((word) => containsPhrase(text, word)) &&
		bomHeadings.some((phrase) => containsPhrase(text, phrase))
	);
}

/** The nodes under the heading at `index`, up to the next heading of the same or a higher level. */
function sectionAfter(
	nodes: readonly RootContent[],
	index: number,
): RootContent[] {
	const heading = nodes[index];
	const depth = heading?.type === "heading" ? heading.depth : 6;
	const rest = nodes.slice(index + 1);
	const end = rest.findIndex(
		(node) => node.type === "heading" && node.depth <= depth,
	);
	return end < 0 ? rest : rest.slice(0, end);
}

/** A README's own bill of materials: the section headed BOM, parts or components, and the table or list it holds. */
export type ReadmeBom = { heading: string; bom?: Bom };

/**
 * The README section that introduces a bill of materials (a heading such as "BOM", "Bill of
 * materials", "Parts" or "Components"), with its first table or list. When several sections have
 * such a heading, the first that holds a table or list wins.
 */
export function bomInReadme(markdown: string): ReadmeBom | undefined {
	const nodes = parseReadme(markdown).children;
	const found = nodes.flatMap((node, index): ReadmeBom[] => {
		if (!isBomHeading(node)) return [];
		const holder = holderIn(sectionAfter(nodes, index));
		return [
			{
				heading: nodeText(node),
				...(holder ? { bom: bomOfHolder(holder) } : {}),
			},
		];
	});
	return found.find((section) => section.bom) ?? found[0];
}

// A file

function delimiterOf(text: string): string {
	const first = text.split(/\r?\n/).find((line) => line.trim() !== "") ?? "";
	const count = (mark: string) => first.split(mark).length;
	return [",", ";", "\t"].reduce((best, mark) =>
		count(mark) > count(best) ? mark : best,
	);
}

function bomFromDelimited(text: string): Bom | undefined {
	const rows = dsvFormat(delimiterOf(text)).parseRows(text);
	if (rows.length === 0) return undefined;
	const table = bomFromRows(rows);
	if (table.nameColumn || !rows.every((row) => row.length === 1)) return table;
	return bomFromLines(
		rows.flatMap((row) => {
			const line = clean(row[0] ?? "");
			return line === ""
				? []
				: [{ text: line, linked: /https?:\/\//.test(line) }];
		}),
	);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

function bomFromJson(text: string): Bom | undefined {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return undefined;
	}
	const array = Array.isArray(data)
		? data
		: isRecord(data)
			? Object.values(data).find(Array.isArray)
			: undefined;
	if (array === undefined) return undefined;
	const objects = array.filter(isRecord);
	if (objects.length > 0) {
		const header = [...new Set(objects.flatMap((entry) => Object.keys(entry)))];
		return bomFromRows([
			header,
			...objects.map((entry) => header.map((key) => String(entry[key] ?? ""))),
		]);
	}
	const strings = array.filter((item) => typeof item === "string");
	return strings.length > 0
		? bomFromLines(
				strings.map((item) => ({ text: clean(item), linked: false })),
			)
		: undefined;
}

/**
 * The bill of materials in a file, by its extension: a table in CSV (comma, semicolon or tab),
 * Markdown or JSON, a list of lines, or a Markdown list. `undefined` when the text holds nothing
 * that looks like a bill of materials.
 */
export function parseBomFile(path: string, text: string): Bom | undefined {
	const body = text.replace(/^﻿/, "");
	const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
	if (extension === "md") return bomInMarkdown(body);
	if (extension === "json") return bomFromJson(body);
	// A spreadsheet (.xlsx) reaches here as the CSV text of its sheet (see xlsx.ts and gather-hardware.ts).
	return bomFromDelimited(body);
}

// Specific or generic

const vague = new Set([...genericParts, ...vagueModifiers]);
const ownParts = new Set(ownPartNames);

const isVagueWord = (word: string): boolean =>
	vague.has(word) ||
	vague.has(word.replace(/s$/, "")) ||
	vague.has(word.replace(/es$/, ""));

/** A quantity written in a name ("2x", "x2", "(2)", "4 pcs") is not part of the part. */
const withoutQuantity = (name: string): string =>
	name
		.replace(/^\s*\d+\s*[x×]?\s+/, "")
		.replace(/\s*[x×]\s?\d+\s*$/i, "")
		.replace(/\(\s*\d+\s*\)/g, " ")
		.replace(/\b\d+\s*(pcs|pieces)\b/gi, " ");

/**
 * Whether a BOM entry is too vague to buy: only a category word ("microcontroller", "display",
 * "LEDs"), perhaps with a colour or size, and no brand, model or value. Any digit, or any word that
 * is not a category or a plain description, makes it specific: "Seeed Studio XIAO RP2040", "10k
 * resistor 0805", "Cherry MX switch". A line that is only the maker's own board ("PCB") is not
 * something to buy, so it is not vague.
 */
export function isGenericPart(name: string): boolean {
	const text = normalise(withoutQuantity(name));
	if (text === "" || /\d/.test(text)) return false;
	if (ownParts.has(text) || ownParts.has(text.replace(/s$/, ""))) return false;
	return text.split(" ").every(isVagueWord);
}
