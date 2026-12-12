import { csvFormatRows } from "d3-dsv";
import { unzipSync } from "fflate";
import { Parser } from "htmlparser2";
import { hasPartNameHeader } from "./bom.ts";

/**
 * Reading a spreadsheet saved by Excel, Google Sheets or LibreOffice (an `.xlsx` file, which is a
 * zip of XML files) as text, so that a bill of materials kept in one is read like a CSV. Only the
 * cells' text is read: no formula is worked out and a date stays the number it is stored as.
 */

/** A spreadsheet is a few kilobytes; one that unpacks to more than this is not read (a zip can expand a thousand times). */
const mostUnpackedBytes = 20 * 1024 * 1024;
/** A bill of materials is a few dozen lines: the rows and columns past these are not read. */
const mostRows = 2000;
const mostColumns = 40;
/** The sheets looked through for the one that lists the parts. */
const mostSheets = 6;

type Rows = string[][];

const xmlName = (name: string): string => name.replace(/^.*:/, "");

/** Walk an XML text, calling `open` and `close` with names that have lost their namespace prefix, and `text` with the decoded text between. */
function walkXml(
	xml: string,
	handlers: {
		open?: (name: string, attributes: Record<string, string>) => void;
		close?: (name: string) => void;
		text?: (text: string) => void;
	},
): void {
	const parser = new Parser(
		{
			onopentag: (name, attributes) =>
				handlers.open?.(xmlName(name), attributes),
			onclosetag: (name) => handlers.close?.(xmlName(name)),
			ontext: (text) => handlers.text?.(text),
		},
		{ xmlMode: true, decodeEntities: true },
	);
	parser.write(xml);
	parser.end();
}

/** The strings a sheet refers to by number (`xl/sharedStrings.xml`). Rich text is joined; the phonetic guide of East Asian text is left out. */
function sharedStrings(xml: string | undefined): string[] {
	if (xml === undefined) return [];
	const strings: string[] = [];
	let current: string | undefined;
	let inText = false;
	let phonetic = 0;
	walkXml(xml, {
		open(name) {
			if (name === "si") current = "";
			else if (name === "rPh") phonetic += 1;
			else if (name === "t") inText = true;
		},
		close(name) {
			if (name === "si") {
				strings.push(current ?? "");
				current = undefined;
			} else if (name === "rPh") phonetic -= 1;
			else if (name === "t") inText = false;
		},
		text(text) {
			if (current !== undefined && inText && phonetic === 0) current += text;
		},
	});
	return strings;
}

/** `B3` is column 1 (counting from 0). */
function columnOf(reference: string): number {
	const letters = /^[A-Za-z]+/.exec(reference)?.[0].toUpperCase() ?? "";
	return (
		[...letters].reduce(
			(total, letter) => total * 26 + letter.charCodeAt(0) - 64,
			0,
		) - 1
	);
}

/** The cells of one sheet (`xl/worksheets/*.xml`) as rows of text; a gap is an empty string. */
function sheetRows(xml: string, strings: readonly string[]): Rows {
	const rows: Rows = [];
	let row: string[] = [];
	let cell: { column: number; type: string; value: string } | undefined;
	let inValue = false;
	walkXml(xml, {
		open(name, attributes) {
			if (name === "row") row = [];
			else if (name === "c") {
				cell = {
					// A cell with no address (some writers leave it out) follows the one before it.
					column:
						attributes.r === undefined ? row.length : columnOf(attributes.r),
					type: attributes.t ?? "n",
					value: "",
				};
			} else if (cell !== undefined && (name === "v" || name === "t")) {
				inValue = true;
			}
		},
		close(name) {
			if (name === "v" || name === "t") inValue = false;
			else if (name === "c" && cell !== undefined) {
				const text =
					cell.type === "s" ? (strings[Number(cell.value)] ?? "") : cell.value;
				if (cell.column >= 0 && cell.column < mostColumns) {
					while (row.length < cell.column) row.push("");
					row[cell.column] = text.trim();
				}
				cell = undefined;
			} else if (name === "row" && rows.length < mostRows) rows.push(row);
		},
		text(text) {
			if (cell !== undefined && inValue) cell.value += text;
		},
	});
	return rows.filter((found) => found.some((text) => text !== ""));
}

/** The files of the workbook in the order of its sheets: `xl/workbook.xml` names them, `xl/_rels/workbook.xml.rels` says where each is. */
function sheetPaths(
	files: Record<string, Uint8Array>,
	text: (path: string) => string | undefined,
): string[] {
	const targets = new Map<string, string>();
	const rels = text("xl/_rels/workbook.xml.rels");
	if (rels !== undefined) {
		walkXml(rels, {
			open(name, attributes) {
				const { Id: id, Target: target } = attributes;
				if (
					name === "Relationship" &&
					id !== undefined &&
					target !== undefined
				) {
					targets.set(id, target.replace(/^\/?(xl\/)?/, "xl/"));
				}
			},
		});
	}
	const ordered: string[] = [];
	const workbook = text("xl/workbook.xml");
	if (workbook !== undefined) {
		walkXml(workbook, {
			open(name, attributes) {
				const target = targets.get(attributes["r:id"] ?? "");
				if (name === "sheet" && target !== undefined) ordered.push(target);
			},
		});
	}
	const found = ordered.filter((path) => files[path] !== undefined);
	if (found.length > 0) return found;
	// No workbook that says which sheet is which: the sheets by their file names.
	return Object.keys(files)
		.filter((path) => /^xl\/worksheets\/[^/]+\.xml$/.test(path))
		.sort();
}

const wantedFile =
	/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/;

/** The sheets of a spreadsheet file as rows of text, in the order of the workbook, or why they cannot be read. */
export function xlsxSheets(
	bytes: Uint8Array,
): { sheets: Rows[] } | { problem: string } {
	let files: Record<string, Uint8Array>;
	try {
		let unpacked = 0;
		files = unzipSync(bytes, {
			filter: (file) => {
				if (!wantedFile.test(file.name)) return false;
				unpacked += file.originalSize;
				if (unpacked > mostUnpackedBytes) {
					throw new Error("it unpacks to more than 20 MB");
				}
				return true;
			},
		});
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		return {
			problem: `it is not a spreadsheet file that can be unpacked (${reason})`,
		};
	}
	const decoder = new TextDecoder();
	const text = (path: string) => {
		const file = files[path];
		return file === undefined ? undefined : decoder.decode(file);
	};
	const paths = sheetPaths(files, text);
	if (paths.length === 0) return { problem: "it holds no sheet" };
	const strings = sharedStrings(text("xl/sharedStrings.xml"));
	return {
		sheets: paths
			.slice(0, mostSheets)
			.map((path) => sheetRows(text(path) ?? "", strings)),
	};
}

/**
 * A spreadsheet file as CSV text: the first sheet that has a column named like a part, or else the
 * first sheet that has anything in it. The text is what `parseBomFile` reads.
 */
export function xlsxToCsv(
	bytes: Uint8Array,
): { text: string } | { problem: string } {
	const read = xlsxSheets(bytes);
	if ("problem" in read) return read;
	const sheet =
		read.sheets.find(hasPartNameHeader) ??
		read.sheets.find((rows) => rows.length > 0);
	if (sheet === undefined) return { problem: "its sheets are empty" };
	return { text: csvFormatRows(sheet) };
}
