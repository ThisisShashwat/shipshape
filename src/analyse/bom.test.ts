// Synthetic: every bill of materials here is written by hand for the case it tests.
import { describe, expect, it } from "vitest";
import { bomInReadme, isGenericPart, parseBomFile } from "./bom.ts";

const labels = (path: string, text: string) =>
	parseBomFile(path, text)?.entries.map((entry) => entry.label);

describe("parseBomFile, CSV", () => {
	const csv = [
		"Item,Qty,Price,Link",
		"Seeed Studio XIAO RP2040,1,$5.40,https://www.seeedstudio.com/x",
		"10k resistor 0805,4,0.02,https://lcsc.com/y",
	].join("\n");

	it("reads the parts and the columns", () => {
		expect(parseBomFile("bom.csv", csv)).toEqual({
			format: "table",
			entries: [
				{
					label: "Seeed Studio XIAO RP2040",
					names: ["Seeed Studio XIAO RP2040"],
				},
				{ label: "10k resistor 0805", names: ["10k resistor 0805"] },
			],
			details: { quantity: true, price: true, link: true },
			nameColumn: true,
		});
	});

	it("reports a missing column", () => {
		const bom = parseBomFile("bom.csv", "Part,Qty\nESP32-S3,1\n");
		expect(bom?.details).toEqual({ quantity: true, price: false, link: false });
	});

	it.each([
		["a semicolon", "Part;Qty;Price\nESP32-S3;1;4\n"],
		["a tab", "Part\tQty\tPrice\nESP32-S3\t1\t4\n"],
		["a byte-order mark", "﻿Part,Qty,Price\nESP32-S3,1,4\n"],
		["Windows line ends", "Part,Qty,Price\r\nESP32-S3,1,4\r\n"],
		["quotes", 'Part,Qty,Price\n"ESP32-S3",1,"4"\n'],
		[
			"a title row above the header",
			"My keyboard BOM,,\nPart,Qty,Price\nESP32-S3,1,4\n",
		],
	])("reads a file with %s", (_, text) => {
		const bom = parseBomFile("parts.csv", text);
		expect(bom?.entries).toEqual([{ label: "ESP32-S3", names: ["ESP32-S3"] }]);
		expect(bom?.details).toEqual({ quantity: true, price: true, link: false });
	});

	it("keeps a comma inside quotes in one cell", () => {
		expect(
			labels("bom.csv", 'Part,Qty\n"Switch, Cherry MX Brown",4\n'),
		).toEqual(["Switch, Cherry MX Brown"]);
	});

	it("names a part by every name column, and skips rows with no name", () => {
		const bom = parseBomFile(
			"bom.csv",
			"Name,Description,Qty\nMicrocontroller,Seeed Studio XIAO RP2040,1\n,,\n",
		);
		expect(bom?.entries).toEqual([
			{
				label: "Microcontroller / Seeed Studio XIAO RP2040",
				names: ["Microcontroller", "Seeed Studio XIAO RP2040"],
			},
		]);
	});

	it("tells a link column from a name column when the header has both words", () => {
		const bom = parseBomFile(
			"bom.csv",
			"Part,Part link,Cost\nESP32-S3,https://x.y,4\n",
		);
		expect(bom?.entries).toHaveLength(1);
		expect(bom?.details).toEqual({ quantity: false, price: true, link: true });
	});

	it("says a table with no column named like a part cannot be read", () => {
		expect(parseBomFile("bom.csv", "Ref,Footprint\nR1,0805\n")).toMatchObject({
			entries: [],
			nameColumn: false,
		});
	});

	it("reads a plain text file of one part per line as a list", () => {
		const bom = parseBomFile(
			"parts.txt",
			"XIAO RP2040\n\nCherry MX Brown x4\n",
		);
		expect(bom).toMatchObject({ format: "list", nameColumn: true });
		expect(bom?.entries.map((entry) => entry.label)).toEqual([
			"XIAO RP2040",
			"Cherry MX Brown x4",
		]);
	});

	it("finds nothing in an empty file", () => {
		expect(parseBomFile("bom.csv", "")).toBeUndefined();
	});
});

describe("parseBomFile, Markdown and JSON", () => {
	it("reads a table in a Markdown file", () => {
		const bom = parseBomFile(
			"BOM.md",
			"# BOM\n\n| Component | Quantity | Price | Where to buy |\n|---|---|---|---|\n| ESP32-S3 | 1 | $4 | [Mouser](https://mouser.com) |\n",
		);
		expect(bom).toMatchObject({
			format: "table",
			entries: [{ label: "ESP32-S3" }],
			details: { quantity: true, price: true, link: true },
		});
	});

	it("reads a list in a Markdown file, with details only when every line has them", () => {
		const full = parseBomFile(
			"bom.md",
			"- 2x ESP32-S3 ($4) [buy](https://x.y)\n- 4x Cherry MX Brown ($0.5) [buy](https://x.y)\n",
		);
		expect(full).toMatchObject({
			format: "list",
			details: { quantity: true, price: true, link: true },
		});
		const partial = parseBomFile(
			"bom.md",
			"- 2x ESP32-S3 ($4) [buy](https://x.y)\n- Cherry MX Brown\n",
		);
		expect(partial?.details).toEqual({
			quantity: false,
			price: false,
			link: false,
		});
	});

	it("reads only the paragraph of a list item, not the list nested in it", () => {
		expect(labels("bom.md", "- Case\n  - 4 screws\n- XIAO RP2040\n")).toEqual([
			"Case",
			"XIAO RP2040",
		]);
	});

	it("finds nothing in a Markdown file with no table or list", () => {
		expect(parseBomFile("bom.md", "Just some words.")).toBeUndefined();
	});

	it("reads a JSON array of objects, and an object that holds one", () => {
		const parts = [
			{ name: "ESP32-S3", qty: 1, url: "https://x.y" },
			{ name: "10k resistor", qty: 4 },
		];
		const expected = {
			format: "table",
			details: { quantity: true, price: false, link: true },
		};
		expect(parseBomFile("bom.json", JSON.stringify(parts))).toMatchObject(
			expected,
		);
		expect(parseBomFile("bom.json", JSON.stringify({ parts }))).toMatchObject(
			expected,
		);
		expect(labels("bom.json", JSON.stringify(parts))).toEqual([
			"ESP32-S3",
			"10k resistor",
		]);
	});

	it("reads a JSON array of strings as a list", () => {
		expect(labels("bom.json", '["XIAO RP2040", "Cherry MX Brown"]')).toEqual([
			"XIAO RP2040",
			"Cherry MX Brown",
		]);
	});

	it("finds nothing in JSON that is broken or holds no list", () => {
		expect(parseBomFile("bom.json", "{ nope")).toBeUndefined();
		expect(parseBomFile("bom.json", '{"a": 1}')).toBeUndefined();
	});
});

describe("bomInReadme", () => {
	const table = "| Part | Qty |\n|---|---|\n| ESP32-S3 | 1 |\n";

	it.each([
		"## BOM",
		"## Bill of Materials (BOM)",
		"### Bill of materials",
		"## Parts",
		"## Parts list",
		"## Components",
		"## Required components 🔩",
	])("finds the section headed %s", (heading) => {
		expect(bomInReadme(`# Keyboard\n\n${heading}\n\n${table}`)).toMatchObject({
			bom: { entries: [{ label: "ESP32-S3" }] },
		});
	});

	it("finds a list under the heading", () => {
		const found = bomInReadme(
			"# Keyboard\n\n## Parts\n\n- XIAO RP2040\n- 4x Cherry MX\n",
		);
		expect(found?.bom).toMatchObject({ format: "list" });
		expect(found?.bom?.entries).toHaveLength(2);
	});

	it("prefers a table to a list in the same section", () => {
		const found = bomInReadme(`## Parts\n\n- one\n\n${table}`);
		expect(found?.bom?.format).toBe("table");
	});

	it("reads a table under a subsection, and stops at the next section of the same level", () => {
		expect(
			bomInReadme(`## Parts\n\n### Electronics\n\n${table}`)?.bom,
		).toBeDefined();
		expect(
			bomInReadme(`## Parts\n\nBuy them.\n\n## Wiring\n\n${table}`),
		).toEqual({
			heading: "Parts",
		});
	});

	it("says the section is there when it holds no table or list", () => {
		expect(
			bomInReadme("## Bill of materials\n\nSee the spreadsheet.\n"),
		).toEqual({
			heading: "Bill of materials",
		});
	});

	it("takes the first section that holds a table or list", () => {
		const found = bomInReadme(
			`## Parts\n\nNone yet.\n\n## Components\n\n${table}`,
		);
		expect(found?.heading).toBe("Components");
	});

	it.each([
		"## 3D printed parts",
		"## Printed parts",
		"## Usage",
		"## Partsbin",
	])("does not take the section headed %s", (heading) => {
		expect(bomInReadme(`${heading}\n\n${table}`)).toBeUndefined();
	});
});

describe("isGenericPart", () => {
	it.each([
		"Microcontroller",
		"microcontroller",
		"MCU",
		"Display",
		"OLED display",
		"small OLED screen",
		"LEDs",
		"Red LED",
		"Battery",
		"Switches",
		"Push button",
		"USB-C connector",
		"Resistors",
		"Sensor",
		"2x Microcontroller",
		"Microcontroller x2",
		"Motor and speaker",
	])("calls %s generic", (name) => {
		expect(isGenericPart(name)).toBe(true);
	});

	it.each([
		"Seeed Studio XIAO RP2040",
		"XIAO RP2040",
		"10k resistor 0805",
		"M3 screws",
		"Cherry MX Brown switch",
		"Raspberry Pi Pico",
		"Adafruit display",
		"WS2812B LED",
		"LiPo battery",
		"Arduino Nano",
		"3.3V regulator",
	])("calls %s specific", (name) => {
		expect(isGenericPart(name)).toBe(false);
	});

	// The maker's own board is listed on its own line and has no brand or model to name.
	it.each(["PCB", "pcb", "PCBs", "1x PCB", "PCB x2", "Printed circuit board"])(
		"does not call the maker's own board %s generic",
		(name) => {
			expect(isGenericPart(name)).toBe(false);
		},
	);

	it.each(["Microcontroller PCB", "Sensor PCB", "Board", "PCB and case"])(
		"still calls %s generic: it is more than the maker's own board",
		(name) => {
			expect(isGenericPart(name)).toBe(true);
		},
	);
});
