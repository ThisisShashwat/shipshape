// Synthetic: the spreadsheets here are built by the tests (`makeXlsx`), or written by openpyxl for
// the case (`synthetic-bom-openpyxl.xlsx`: a cover sheet, then a BOM with a title row and a gap).
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { parseBomFile } from "./bom.ts";
import { xlsxSheets, xlsxToCsv } from "./xlsx.ts";

type Sheet = { name: string; xml: string };

const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

const cellXml = (reference: string, value: string, type?: string) =>
	`<c r="${reference}"${type ? ` t="${type}"` : ""}><v>${value}</v></c>`;

/** One sheet from rows of cell XML, written the way Excel does (shared strings, numbers by value). */
const sheetXml = (rows: string[][]) =>
	`${header}<worksheet ${ns}><sheetData>${rows
		.map((cells, index) => `<row r="${index + 1}">${cells.join("")}</row>`)
		.join("")}</sheetData></worksheet>`;

/** A zip with the parts of a workbook: the sheets in the order given, and the shared strings. */
function makeXlsx(
	sheets: Sheet[],
	shared: string[] = [],
	extra: Record<string, string> = {},
): Uint8Array {
	const files: Record<string, Uint8Array> = {
		"[Content_Types].xml": strToU8(`${header}<Types/>`),
		"xl/workbook.xml": strToU8(
			`${header}<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
				.map(
					(sheet, index) =>
						`<sheet name="${sheet.name}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
				)
				.join("")}</sheets></workbook>`,
		),
		"xl/_rels/workbook.xml.rels": strToU8(
			`${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
				.map(
					(_, index) =>
						`<Relationship Id="rId${index + 1}" Type="x" Target="worksheets/sheet${index + 1}.xml"/>`,
				)
				.join("")}</Relationships>`,
		),
		"xl/sharedStrings.xml": strToU8(
			`${header}<sst ${ns}>${shared.map((text) => `<si><t>${text}</t></si>`).join("")}</sst>`,
		),
	};
	sheets.forEach((sheet, index) => {
		files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheet.xml);
	});
	for (const [path, xml] of Object.entries(extra)) files[path] = strToU8(xml);
	return zipSync(files);
}

const bomSheet = sheetXml([
	[
		cellXml("A1", "0", "s"),
		cellXml("B1", "1", "s"),
		cellXml("C1", "2", "s"),
		cellXml("D1", "3", "s"),
	],
	[
		cellXml("A2", "4", "s"),
		cellXml("B2", "1"),
		cellXml("C2", "5.4"),
		cellXml("D2", "5", "s"),
	],
	[cellXml("A3", "6", "s"), cellXml("B3", "4"), cellXml("C3", "0.02")],
]);
const bomStrings = [
	"Item",
	"Qty",
	"Price",
	"Link",
	"Seeed Studio XIAO RP2040",
	"https://seeed.example/x",
	"10k resistor 0805",
];

describe("xlsxSheets", () => {
	it("reads the cells of a sheet as rows of text: shared strings by their number, numbers as stored", () => {
		const read = xlsxSheets(
			makeXlsx([{ name: "BOM", xml: bomSheet }], bomStrings),
		);
		expect(read).toEqual({
			sheets: [
				[
					["Item", "Qty", "Price", "Link"],
					["Seeed Studio XIAO RP2040", "1", "5.4", "https://seeed.example/x"],
					["10k resistor 0805", "4", "0.02"],
				],
			],
		});
	});

	it("reads a cell by its address, so a gap is an empty cell", () => {
		const gap = sheetXml([
			[cellXml("A1", "0", "s"), cellXml("C1", "1", "s")],
			[cellXml("B2", "2", "s")],
		]);
		const read = xlsxSheets(
			makeXlsx([{ name: "S", xml: gap }], ["a", "c", "b"]),
		);
		expect(read).toEqual({
			sheets: [
				[
					["a", "", "c"],
					["", "b"],
				],
			],
		});
	});

	it("reads inline strings, formula strings, rich text and decodes entities", () => {
		const sheet = sheetXml([
			[
				'<c r="A1" t="inlineStr"><is><t>Tom &amp; Jerry</t></is></c>',
				'<c r="B1" t="str"><f>A1</f><v>from a formula</v></c>',
				'<c r="C1" t="inlineStr"><is><r><t>rich </t></r><r><t>text</t></r></is></c>',
			],
		]);
		expect(xlsxSheets(makeXlsx([{ name: "S", xml: sheet }]))).toEqual({
			sheets: [[["Tom & Jerry", "from a formula", "rich text"]]],
		});
	});

	it("joins the runs of a rich shared string and leaves out its phonetic guide", () => {
		const sheet = sheetXml([[cellXml("A1", "0", "s")]]);
		const read = xlsxSheets(
			makeXlsx([{ name: "S", xml: sheet }], [], {
				"xl/sharedStrings.xml": `${header}<sst ${ns}><si><r><t>ESP</t></r><r><t>32</t></r><rPh sb="0" eb="1"><t>えいち</t></rPh></si></sst>`,
			}),
		);
		expect(read).toEqual({ sheets: [[["ESP32"]]] });
	});

	it("reads a cell that has no address after the one before it", () => {
		const sheet = `${header}<worksheet ${ns}><sheetData><row><c t="inlineStr"><is><t>a</t></is></c><c t="inlineStr"><is><t>b</t></is></c></row></sheetData></worksheet>`;
		expect(xlsxSheets(makeXlsx([{ name: "S", xml: sheet }]))).toEqual({
			sheets: [[["a", "b"]]],
		});
	});

	it("reads the sheets in the order of the workbook, not of their file names", () => {
		const one = sheetXml([[cellXml("A1", "0", "s")]]);
		const two = sheetXml([[cellXml("A1", "1", "s")]]);
		// The workbook's first sheet is stored as sheet2.xml and its second as sheet1.xml.
		const bytes = makeXlsx(
			[
				{ name: "One", xml: two },
				{ name: "Two", xml: one },
			],
			["x", "y"],
			{
				"xl/_rels/workbook.xml.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x" Target="worksheets/sheet2.xml"/><Relationship Id="rId2" Type="x" Target="worksheets/sheet1.xml"/></Relationships>`,
			},
		);
		// sheet1.xml is `two` ("one" in the test's names, shared string 1 = "y") and sheet2.xml is `one` (shared string 0 = "x").
		expect(xlsxSheets(bytes)).toEqual({ sheets: [[["x"]], [["y"]]] });
	});

	it("falls back to the sheet files by name when the workbook does not say which is which", () => {
		const sheet = sheetXml([[cellXml("A1", "0", "s")]]);
		const bytes = zipSync({
			"xl/worksheets/sheet1.xml": strToU8(sheet),
			"xl/sharedStrings.xml": strToU8(
				`${header}<sst ${ns}><si><t>solo</t></si></sst>`,
			),
		});
		expect(xlsxSheets(bytes)).toEqual({ sheets: [[["solo"]]] });
	});

	it("says a file that is not a zip, or has no sheet, cannot be read", () => {
		expect(xlsxSheets(strToU8("name,qty\nx,1\n"))).toMatchObject({
			problem: expect.stringContaining("not a spreadsheet file"),
		});
		expect(xlsxSheets(zipSync({ "readme.txt": strToU8("hi") }))).toEqual({
			problem: "it holds no sheet",
		});
	});

	it("does not unpack a file that declares more than 20 MB of sheets", () => {
		const big = `${header}<worksheet ${ns}><sheetData>${" ".repeat(21 * 1024 * 1024)}</sheetData></worksheet>`;
		const read = xlsxSheets(makeXlsx([{ name: "S", xml: big }]));
		expect(read).toMatchObject({ problem: expect.stringContaining("20 MB") });
	});
});

describe("xlsxToCsv", () => {
	it("gives the sheet as CSV text that parseBomFile reads, with the same entries and details as a CSV file", () => {
		const csv = xlsxToCsv(
			makeXlsx([{ name: "BOM", xml: bomSheet }], bomStrings),
		);
		if (!("text" in csv)) throw new Error("expected CSV text");
		const bom = parseBomFile("BOM.xlsx", csv.text);
		expect(bom).toEqual(
			parseBomFile(
				"bom.csv",
				"Item,Qty,Price,Link\nSeeed Studio XIAO RP2040,1,5.4,https://seeed.example/x\n10k resistor 0805,4,0.02\n",
			),
		);
		expect(bom?.entries.map((entry) => entry.label)).toEqual([
			"Seeed Studio XIAO RP2040",
			"10k resistor 0805",
		]);
		expect(bom?.details).toEqual({ quantity: true, price: true, link: true });
	});

	it("picks the first sheet that has a column named like a part, not the cover", () => {
		const cover = sheetXml([
			['<c r="A1" t="inlineStr"><is><t>Keyboard project</t></is></c>'],
		]);
		const csv = xlsxToCsv(
			makeXlsx(
				[
					{ name: "Cover", xml: cover },
					{ name: "BOM", xml: bomSheet },
				],
				bomStrings,
			),
		);
		expect(csv).toMatchObject({
			text: expect.stringContaining("Seeed Studio"),
		});
	});

	it("falls back to the first sheet that has anything when none names a part", () => {
		const other = sheetXml([
			[cellXml("A1", "0", "s"), cellXml("B1", "1", "s")],
		]);
		const csv = xlsxToCsv(
			makeXlsx([{ name: "S", xml: other }], ["Ref", "Footprint"]),
		);
		expect(csv).toEqual({ text: "Ref,Footprint" });
	});

	it("says a workbook of empty sheets has nothing to read", () => {
		const empty = sheetXml([]);
		expect(xlsxToCsv(makeXlsx([{ name: "S", xml: empty }]))).toEqual({
			problem: "its sheets are empty",
		});
	});

	it("reads a file written by openpyxl: the cover is skipped, the title row and the gap are tolerated", () => {
		const bytes = new Uint8Array(
			readFileSync(new URL("./synthetic-bom-openpyxl.xlsx", import.meta.url)),
		);
		const csv = xlsxToCsv(bytes);
		if (!("text" in csv)) throw new Error("expected CSV text");
		const bom = parseBomFile("BOM.xlsx", csv.text);
		expect(bom?.nameColumn).toBe(true);
		expect(bom?.entries.map((entry) => entry.label)).toEqual([
			"Seeed Studio XIAO RP2040",
			"Cherry MX Brown switch",
			"1N4148 diode",
			"Microcontroller",
		]);
		expect(bom?.details).toEqual({ quantity: true, price: true, link: true });
	});
});
