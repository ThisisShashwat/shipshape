import { dsvFormat } from "d3-dsv";
import {
	type ImportField,
	importFieldNames,
	importHeaders,
} from "../catalogue/import-headers.ts";
import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";

export type Delimiter = "," | "\t" | ";";

/** One usable row of the file. */
export type ImportedRow = {
	/** The row's place among the rows with something in them, counting from 1 (the header is not counted). */
	row: number;
	submission: Submission;
};

export type RowProblem = { row: number; message: string };

export type Imported = {
	rows: ImportedRow[];
	/** Rows that cannot be used, and why. They are not in `rows`. */
	problems: RowProblem[];
	/** How many columns were dropped because shipshape does not read them. Their names and values are gone. */
	ignoredColumns: number;
	delimiter: Delimiter;
};

export type ImportResult =
	| { ok: true; value: Imported }
	| { ok: false; message: string };

/** The comparison form of a column name: lower case, letters and digits only. */
export const headerKey = (name: string): string =>
	name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The delimiter of a file: the one of comma, tab and semicolon that the header line has most of,
 * outside quotes. A header with none of them (one column) is a comma file.
 */
export function detectDelimiter(text: string): Delimiter {
	const counts: Record<Delimiter, number> = { ",": 0, "\t": 0, ";": 0 };
	let quoted = false;
	for (const char of text) {
		if (char === '"') quoted = !quoted;
		else if (!quoted && (char === "\n" || char === "\r")) break;
		else if (!quoted && char in counts) counts[char as Delimiter] += 1;
	}
	const [first] = (Object.entries(counts) as [Delimiter, number][]).sort(
		(a, b) => b[1] - a[1],
	);
	return first && first[1] > 0 ? first[0] : ",";
}

const knownFields = Object.keys(importHeaders) as ImportField[];

/** The field a column holds, when it is one shipshape reads. The first column of a field wins; a second one is not read. */
function fieldOf(
	name: string,
	taken: ReadonlySet<ImportField>,
): ImportField | undefined {
	const key = headerKey(name);
	return knownFields.find(
		(field) => !taken.has(field) && importHeaders[field].includes(key),
	);
}

/** Which column holds which field. */
function mapColumns(header: readonly string[]): {
	columns: Map<ImportField, number>;
	ignored: number;
} {
	const columns = new Map<ImportField, number>();
	let ignored = 0;
	for (const [index, name] of header.entries()) {
		const field = fieldOf(name, new Set(columns.keys()));
		if (field) columns.set(field, index);
		else ignored += 1;
	}
	return { columns, ignored };
}

function isCalendarDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** `cli, library` and `cli;library` and `cli library` all give two types. A word that is no type is the problem returned. */
function parseTypes(
	cell: string,
): { types: ProjectType[] } | { problem: string } {
	const types: ProjectType[] = [];
	for (const word of cell.split(/[\s,;|]+/)) {
		if (word === "") continue;
		if (!(projectTypes as readonly string[]).includes(word)) {
			return { problem: `'${word}' is not a project type` };
		}
		if (!types.includes(word as ProjectType)) types.push(word as ProjectType);
	}
	return { types };
}

type Cells = Partial<Record<ImportField, string>>;

/** One row's known cells as a submission, or the one thing wrong with it. */
function toSubmission(cells: Cells): Submission | { problem: string } {
	const codeUrl = cells.codeUrl ?? "";
	if (codeUrl === "") return { problem: "has no Code URL" };
	const types = parseTypes(cells.types ?? "");
	if ("problem" in types) return types;
	const previous = cells.previousSubmissionDate ?? "";
	if (previous !== "" && !isCalendarDate(previous)) {
		return {
			problem: `has a previous submission date that is not written year-month-day (${previous.length > 20 ? "too long to show" : `'${previous}'`})`,
		};
	}
	return {
		codeUrl,
		playableUrl: cells.playableUrl ?? "",
		...(cells.screenshotUrl ? { screenshotUrl: cells.screenshotUrl } : {}),
		...(cells.description ? { description: cells.description } : {}),
		...(types.types.length > 0 ? { types: types.types } : {}),
		...(previous !== "" ? { previousSubmissionDate: previous } : {}),
	};
}

/** The cells of one row that belong to known columns: everything else is left behind here and never kept. */
function knownCells(
	cells: readonly string[],
	columns: ReadonlyMap<ImportField, number>,
): Cells {
	const known: Cells = {};
	for (const [field, index] of columns) {
		known[field] = (cells[index] ?? "").trim();
	}
	return known;
}

const isBlank = (cells: readonly string[]) =>
	cells.every((cell) => cell.trim() === "");

/**
 * Read a CSV, TSV or semicolon file, or rows pasted from a spreadsheet, as submissions. The
 * delimiter is found, a byte-order mark is dropped, and columns are matched by name without
 * regard to case, spaces or punctuation. **Every column that is not one of the known ones is
 * dropped at once**, so what a person would not want kept (a name, an email, an address) never
 * leaves this function, and only how many columns were dropped is said. A row that cannot be used is
 * reported with its number and left out; a file with no Code URL column cannot be read.
 */
export function importRows(text: string): ImportResult {
	const clean = text.replace(/^﻿/, "");
	if (clean.trim() === "") return { ok: false, message: "The file is empty." };
	const delimiter = detectDelimiter(clean);
	const [header, ...body] = dsvFormat(delimiter).parseRows(clean);
	const { columns, ignored } = mapColumns(header ?? []);
	if (!columns.has("codeUrl")) {
		return {
			ok: false,
			message: `The file has no ${importFieldNames.codeUrl} column. Name the column that holds the repository link "${importFieldNames.codeUrl}" (a ${importFieldNames.playableUrl}, ${importFieldNames.screenshotUrl}, ${importFieldNames.description}, ${importFieldNames.types} and ${importFieldNames.previousSubmissionDate} column are read too, and every other column is dropped).`,
		};
	}
	const rows: ImportedRow[] = [];
	const problems: RowProblem[] = [];
	let row = 0;
	for (const cells of body) {
		if (isBlank(cells)) continue;
		row += 1;
		const submission = toSubmission(knownCells(cells, columns));
		if ("problem" in submission) {
			problems.push({ row, message: `Row ${row} ${submission.problem}.` });
		} else {
			rows.push({ row, submission });
		}
	}
	return {
		ok: true,
		value: { rows, problems, ignoredColumns: ignored, delimiter },
	};
}
