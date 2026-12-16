// Synthetic: the files, README and bills of materials are written by hand for each case.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Evidence } from "../../model/outcome.ts";
import { hardwareBomChecks } from "./hardware-bom.ts";
import { type HardwareCase, runHardware } from "./test-hardware.ts";

const run = (id: string, input: HardwareCase) =>
	runHardware(hardwareBomChecks, id, input);

const evidenceOf = (outcome: ReturnType<typeof run>, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item: Evidence) => item.label === label)
		: undefined;

const goodBom = [
	"Item,Qty,Price,Link",
	"Seeed Studio XIAO RP2040,1,$5.40,https://seeedstudio.com/x",
	"10k resistor 0805,4,0.02,https://lcsc.com/y",
].join("\n");

const vagueBom = [
	"Item,Qty",
	"Microcontroller,1",
	"Seeed Studio XIAO RP2040,1",
	"Display,1",
	"10k resistor 0805,4",
].join("\n");

const table = "| Part | Qty |\n|---|---|\n| ESP32-S3 | 1 |\n";

describe("HW-BOM", () => {
	it.each([
		["bom.csv"],
		["docs/BOM.md"],
		["hardware/bill-of-materials.csv"],
		["parts.json"],
		["bom/keyboard.csv"],
		["BOM.xlsx"],
		// Named for the project, as real makers name them.
		["Vortex Bill of Materials.csv"],
		["docs/MacroPad_BOM.csv"],
	])("is met by %s", (path) => {
		const outcome = run("HW-BOM", { paths: [path] });
		expect(outcome.kind).toBe("met");
		expect(evidenceOf(outcome, "Bill of materials")).toMatchObject({
			url: `https://github.com/o/r/blob/main/${path.split("/").map(encodeURIComponent).join("/")}`,
		});
	});

	it("is met by a README section with a table, and says how many lines", () => {
		const outcome = run("HW-BOM", {
			readme: `# Keyboard\n\n## Parts\n\n${table}`,
		});
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				'The project has a bill of materials: the README\'s "Parts" section.',
		});
		expect(evidenceOf(outcome, "Bill of materials")?.value).toBe(
			'the README\'s "Parts" section, 1 line',
		);
	});

	it("fails with nothing, and says where it looked", () => {
		const outcome = run("HW-BOM", {
			paths: ["firmware/code.py"],
			readme: "# Pad\n\nA macro pad with an RP2040.\n",
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("There is no bill of materials"),
		});
		expect(evidenceOf(outcome, "README section")?.value).toBe("none");
	});

	it("fails when the README has the section but it holds no table or list", () => {
		const outcome = run("HW-BOM", {
			paths: ["a.kicad_pcb"],
			readme: "# Pad\n\n## Bill of materials\n\nSee my spreadsheet.\n",
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				'The README has a "Bill of materials" section, but it holds no table or list',
			),
		});
	});

	it("does not ask a project of 3D models and nothing else", () => {
		expect(
			run("HW-BOM", {
				paths: ["case.stl", "case.step"],
				readme: "# Desk stand\n\nA stand for a phone.\n",
			}),
		).toMatchObject({ kind: "notApplicable" });
	});

	it("still asks a model project that names electronics", () => {
		expect(
			run("HW-BOM", {
				paths: ["case.stl"],
				readme: "# Case\n\nA case for the RP2040 board.\n",
			}).kind,
		).toBe("notMet");
	});

	it("says when the file list could not be read", () => {
		expect(
			run("HW-BOM", {
				more: {
					tree: {
						ok: false,
						why: { reason: "timeout" },
						source: { label: "t", url: "u", readAt: "" },
					},
				},
			}),
		).toMatchObject({ kind: "unavailable", why: { reason: "timeout" } });
	});

	it("finds a BOM even when there is no README", () => {
		expect(run("HW-BOM", { paths: ["bom.csv"], readme: null }).kind).toBe(
			"met",
		);
	});
});

describe("HW-BOM-SPECIFIC", () => {
	const bom = (text: string) => ({
		paths: ["bom.csv"],
		texts: { "bom.csv": text },
	});

	it("is met when every entry names a part", () => {
		expect(run("HW-BOM-SPECIFIC", bom(goodBom))).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("Every one of the 2 entries in bom.csv"),
		});
	});

	it("fails an entry like 'Microcontroller' beside 'Seeed Studio XIAO RP2040', and lists each vague one", () => {
		const outcome = run("HW-BOM-SPECIFIC", bom(vagueBom));
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				'2 of 4 entries in bom.csv are too vague to buy: "Microcontroller"; "Display"',
			),
		});
		expect(evidenceOf(outcome, "Entries too vague to buy")?.value).toBe(
			"Microcontroller\nDisplay",
		);
	});

	it("does not fail the maker's own board listed as 'PCB' beside parts that are named", () => {
		const outcome = run("HW-BOM-SPECIFIC", {
			readme:
				"# K\n\n## Bill of materials\n\n- Seeed Studio XIAO RP2040\n- PCB\n- Cherry MX Brown switch x3\n- 3D printed case\n",
		});
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("Every one of the 4 entries"),
		});
	});

	it("says 'is' for one vague entry", () => {
		const outcome = run("HW-BOM-SPECIFIC", bom("Part\nSensor\nESP32-S3\n"));
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"1 of 2 entries in bom.csv is too vague",
			),
		});
	});

	it("reads the README's table when there is no BOM file", () => {
		const outcome = run("HW-BOM-SPECIFIC", {
			readme: "# K\n\n## Parts\n\n| Part | Qty |\n|---|---|\n| Switch | 4 |\n",
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining('the README\'s "Parts" section'),
		});
	});

	it("prefers the file to the README's table", () => {
		const outcome = run("HW-BOM-SPECIFIC", {
			...bom(goodBom),
			readme: "# K\n\n## Parts\n\n| Part | Qty |\n|---|---|\n| Switch | 4 |\n",
		});
		expect(outcome.kind).toBe("met");
	});

	it("fails a BOM with no parts in it", () => {
		expect(run("HW-BOM-SPECIFIC", bom("Item,Qty\n"))).toMatchObject({
			kind: "notMet",
			summary: "bom.csv has no parts listed.",
		});
	});

	it("steps aside when there is no BOM, which HW-BOM reports", () => {
		expect(run("HW-BOM-SPECIFIC", {})).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("HW-BOM"),
		});
	});

	describe("a spreadsheet (.xlsx), which the gatherer keeps as base64 text", () => {
		// Written by openpyxl for the case: a cover sheet, then the BOM (Microcontroller is its one vague part).
		const sheet = new Uint8Array(
			readFileSync(
				new URL("../../analyse/synthetic-bom-openpyxl.xlsx", import.meta.url),
			),
		);

		it("is read like a CSV file: the same finding, the file's name apart", () => {
			const asSheet = run("HW-BOM-SPECIFIC", {
				paths: ["BOM.xlsx"],
				texts: { "BOM.xlsx": { spreadsheet: sheet } },
			});
			expect(asSheet).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining('"Microcontroller"'),
			});
			const asCsv = run("HW-BOM-SPECIFIC", {
				paths: ["BOM.csv"],
				texts: {
					"BOM.csv": [
						"Item,Qty,Price,Link",
						"Seeed Studio XIAO RP2040,1,5.4,https://www.seeedstudio.com/x",
						"Cherry MX Brown switch,4,0.9,https://example.com/mx",
						"1N4148 diode,4,0.02,",
						"Microcontroller,1,,",
					].join("\n"),
				},
			});
			expect(JSON.stringify(asSheet).replaceAll("BOM.xlsx", "BOM.csv")).toBe(
				JSON.stringify(asCsv),
			);
		});

		it("is read by HW-BOM-ALL and HW-BOM-DETAILS too: the columns it has are known", () => {
			const input = {
				paths: ["BOM.xlsx"],
				texts: { "BOM.xlsx": { spreadsheet: sheet } },
			};
			expect(run("HW-BOM-DETAILS", input)).not.toMatchObject({
				kind: "unavailable",
			});
			expect(run("HW-BOM-ALL", input)).not.toMatchObject({
				kind: "unavailable",
			});
		});

		it("says a file that is not a spreadsheet cannot be read, and why", () => {
			const outcome = run("HW-BOM-SPECIFIC", {
				paths: ["BOM.xlsx"],
				texts: {
					"BOM.xlsx": { spreadsheet: new TextEncoder().encode("name,qty\n") },
				},
			});
			expect(outcome).toMatchObject({
				kind: "unavailable",
				why: { reason: "unreadable-format" },
				summary: expect.stringContaining(
					"BOM.xlsx could not be read: shipshape cannot read it (a spreadsheet (.xlsx): it is not a spreadsheet file that can be unpacked",
				),
			});
		});

		it("says a spreadsheet that could not be fetched could not be read", () => {
			expect(
				run("HW-BOM-SPECIFIC", {
					paths: ["BOM.xlsx"],
					texts: { "BOM.xlsx": { reason: "too-large" } },
				}),
			).toMatchObject({ kind: "unavailable", why: { reason: "too-large" } });
		});
	});

	it("says a file that could not be fetched could not be read", () => {
		expect(
			run("HW-BOM-SPECIFIC", {
				paths: ["bom.csv"],
				texts: { "bom.csv": { reason: "too-large" } },
			}),
		).toMatchObject({ kind: "unavailable", why: { reason: "too-large" } });
		expect(
			run("HW-BOM-SPECIFIC", {
				paths: ["bom.csv"],
				hardwareFailed: { reason: "timeout" },
			}),
		).toMatchObject({ kind: "unavailable", why: { reason: "timeout" } });
	});

	it("says a table with no column named like a part cannot be read", () => {
		expect(
			run("HW-BOM-SPECIFIC", bom("Ref,Footprint\nR1,0805\n")),
		).toMatchObject({
			kind: "unavailable",
			why: { reason: "unreadable-format" },
			summary: expect.stringContaining("no column is named like a part"),
		});
	});

	it("reads the next bill of materials when the first file named like one is not a list of parts", () => {
		// The shape of a real repository: a log whose name has `bom` in it, shallower than the real CSV.
		const log = "docs/records/2026-12-16_bom_swap_test_run.txt";
		const csv = "hardware/build/manufacturing/bom_board.csv";
		const texts = {
			[log]: [
				"Acceptance record after the swap (2026-12-16)",
				"============================================================",
				"[scope] 17 types / 21 references: J1 C1 C3 C4 U7 R4 L1",
				"  checked: docs/stock-check.md",
				"  geometry: 27/27 have a footprint",
				"[build] python workflow/build.py build",
				"components=64, wires=150, nets=59",
				"",
			].join("\n"),
			[csv]:
				"Comment,Designator,Footprint\nSTM32F103C8T6,U1,LQFP-48\n10k 0603 resistor,R1,0603\n",
		};
		expect(run("HW-BOM-SPECIFIC", { paths: [log, csv], texts })).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(csv),
		});
	});

	it("names the words that would do in every language it reads, so a maker writing in Italian is not told only English ones", () => {
		const outcome = run("HW-BOM-SPECIFIC", bom("Ref,Footprint\nR1,0805\n"));
		const summary = outcome.kind === "unavailable" ? outcome.summary : "";
		for (const word of [
			"English: name, item, part",
			"Spanish: nombre, componente",
			"Portuguese: nome, componente, peça",
			"French: nom, composant, pièce, désignation",
			"German: name, bauteil, komponente, bezeichnung",
			"Italian: nome, componente, parte, descrizione",
		]) {
			expect(summary).toContain(word);
		}
	});

	it("reads a table whose name column is written in another language, and judges its parts", () => {
		expect(
			run(
				"HW-BOM-SPECIFIC",
				bom(
					"Componente,Cantidad\nMicrocontrolador,1\nResistencia 10k 0805,4\n",
				),
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Microcontrolador"),
		});
		expect(
			run(
				"HW-BOM-SPECIFIC",
				bom("Désignation,Quantité\nSeeed Studio XIAO RP2040,1\n"),
			),
		).toMatchObject({ kind: "met" });
	});

	it("says a file with nothing like a list of parts in it cannot be read", () => {
		expect(
			run("HW-BOM-SPECIFIC", {
				paths: ["bom.md"],
				texts: { "bom.md": "Coming soon." },
			}),
		).toMatchObject({
			kind: "unavailable",
			summary: expect.stringContaining(
				"nothing in it looks like a list of parts",
			),
		});
	});
});

describe("HW-BOM-DETAILS", () => {
	const bom = (text: string) => ({
		paths: ["bom.csv"],
		texts: { "bom.csv": text },
	});

	it("is met with a quantity, a price and a link", () => {
		expect(run("HW-BOM-DETAILS", bom(goodBom)).kind).toBe("met");
	});

	it("names what is missing", () => {
		const outcome = run("HW-BOM-DETAILS", bom("Part,Qty\nESP32-S3,1\n"));
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary:
				"bom.csv does not give a price, or a place to buy it for each part.",
		});
		expect(evidenceOf(outcome, "Columns")?.value).toBe(
			"a quantity: yes\na price: no\na place to buy it: no",
		);
	});

	it("reads a list BOM line by line", () => {
		const full = run("HW-BOM-DETAILS", {
			readme:
				"# K\n\n## Parts\n\n- 2x ESP32-S3 ($4) [buy](https://x.y)\n- 4x Switch ($1) [buy](https://x.y)\n",
		});
		expect(full.kind).toBe("met");
		const partial = run("HW-BOM-DETAILS", {
			readme: "# K\n\n## Parts\n\n- 2x ESP32-S3 ($4)\n- Switch\n",
		});
		expect(partial).toMatchObject({ kind: "notMet" });
		expect(evidenceOf(partial, "Every line gives")).toBeDefined();
	});

	it("steps aside with no BOM and is unavailable for one that cannot be read", () => {
		expect(run("HW-BOM-DETAILS", {}).kind).toBe("notApplicable");
		expect(
			run("HW-BOM-DETAILS", {
				paths: ["bom.csv"],
				hardwareFailed: { reason: "timeout" },
			}).kind,
		).toBe("unavailable");
	});
});

describe("HW-BOM-ALL", () => {
	const kicad = `(kicad_sch (lib_symbols (symbol "Device:R" (property "Reference" "R") (property "Value" "R")))
  (symbol (lib_id "Device:R") (property "Reference" "R1") (property "Value" "10k"))
  (symbol (lib_id "Device:C") (property "Reference" "C1") (property "Value" "100nF")))`;

	it("always asks a person, and shows what the BOM lists", () => {
		const outcome = run("HW-BOM-ALL", {
			paths: ["bom.csv"],
			texts: { "bom.csv": goodBom },
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceOf(outcome, "Parts listed")?.value).toBe(
			"Seeed Studio XIAO RP2040; 10k resistor 0805",
		);
		expect(
			evidenceOf(
				outcome,
				"Values in the schematic that the BOM does not mention",
			)?.value,
		).toBe("no KiCad schematic was read");
	});

	it("shows the parts the README names that the BOM leaves out", () => {
		const outcome = run("HW-BOM-ALL", {
			paths: ["bom.csv"],
			texts: { "bom.csv": "Part\nXIAO RP2040\n" },
			readme:
				"# Watch\n\nIt has a XIAO RP2040, a LiPo battery and an OLED display.\n",
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"other parts or values turned up elsewhere that it does not mention",
			),
		});
		expect(
			evidenceOf(outcome, "Parts the README names that the BOM does not")
				?.value,
		).toBe("battery, lipo, display, oled");
	});

	it("shows the values of the schematic that the BOM does not mention", () => {
		const outcome = run("HW-BOM-ALL", {
			paths: ["bom.csv", "board.kicad_sch"],
			texts: { "bom.csv": "Part\n10k resistor\n", "board.kicad_sch": kicad },
		});
		expect(
			evidenceOf(
				outcome,
				"Values in the schematic that the BOM does not mention",
			)?.value,
		).toBe("100nF");
	});

	it("says how many schematic values it checked when the BOM mentions them all", () => {
		const outcome = run("HW-BOM-ALL", {
			paths: ["bom.csv", "board.kicad_sch"],
			texts: {
				"bom.csv": "Part\n10k resistor\n100nF capacitor\n",
				"board.kicad_sch": kicad,
			},
		});
		expect(
			evidenceOf(
				outcome,
				"Values in the schematic that the BOM does not mention",
			)?.value,
		).toBe("none (2 values checked)");
	});

	describe("the parts a firmware names", () => {
		const label = "Parts the firmware names that the BOM does not mention";
		// Synthetic: an Arduino sketch with an OLED, a sensor and some pins.
		const sketch =
			"#include <Adafruit_SSD1306.h>\n#include <DHT.h>\n#define DHTTYPE DHT22\n#define PIN_OLED_SDA 4\nconst int LED_PIN = 13;\nconst int GPIO26 = 26;\nAdafruit_SSD1306 oled(128, 64, &Wire);\nDHT dht(2, DHT22);\n";
		const bom = "Part\nArduino Uno\n";

		it("shows the parts a sketch names that the BOM leaves out, a pin name not among them", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv", "weather/weather.ino"],
				texts: { "bom.csv": bom, "weather/weather.ino": sketch },
			});
			expect(evidenceOf(outcome, label)?.value).toBe("SSD1306; DHT22; oled");
			expect(outcome.summary).toContain(
				"other parts or values turned up elsewhere",
			);
		});

		it("is met by a BOM that mentions each part by its number or its word", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv", "weather/weather.ino"],
				texts: {
					"bom.csv": `${bom}0.96in OLED display SSD1306\nDHT22 humidity module\n`,
					"weather/weather.ino": sketch,
				},
			});
			expect(evidenceOf(outcome, label)?.value).toBe("none (3 parts checked)");
			expect(outcome.summary).toContain("nothing else was found");
		});

		it("says when the firmware names no part it can recognise", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv", "a/a.ino"],
				texts: {
					"bom.csv": bom,
					"a/a.ino":
						"const int LED_PIN = 13;\nvoid loop() { digitalWrite(LED_PIN, HIGH); }\n",
				},
			});
			expect(evidenceOf(outcome, label)?.value).toBe(
				"the firmware names no parts that could be recognised",
			);
		});

		it("says when no firmware source was read", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv"],
				texts: { "bom.csv": bom },
			});
			expect(evidenceOf(outcome, label)?.value).toBe(
				"no firmware source was read",
			);
		});

		it("reads a program beside a PlatformIO file, and a C file only when it is firmware", () => {
			const board = "#include <Arduino.h>\nServo servo;\nMPU6050 imu;\n";
			const named = run("HW-BOM-ALL", {
				paths: ["bom.csv", "platformio.ini", "src/main.cpp"],
				texts: { "bom.csv": bom, "src/main.cpp": board },
			});
			expect(evidenceOf(named, label)?.value).toBe("MPU6050; servo");
			const desktop = run("HW-BOM-ALL", {
				paths: ["bom.csv", "main.c"],
				texts: {
					"bom.csv": bom,
					"main.c": "#include <stdio.h>\nint ABC123 = 1;\n",
				},
			});
			expect(evidenceOf(desktop, label)?.value).toBe(
				"no firmware source was read",
			);
		});
	});

	describe("a KiCad 5 schematic (a .sch in a project with a .kicad_pcb)", () => {
		// Synthetic: two parts and a power symbol in the line format.
		const legacy =
			'EESchema Schematic File Version 2\n$Comp\nL Device:R R1\nF 0 "R1" H 0 0 50  0000 C CNN\nF 1 "10k" H 0 0 50  0000 C CNN\n$EndComp\n$Comp\nL Device:C C1\nF 0 "C1" H 0 0 50  0000 C CNN\nF 1 "100nF" H 0 0 50  0000 C CNN\n$EndComp\n$Comp\nL power:GND #PWR01\nF 0 "#PWR01" H 0 0 50  0001 C CNN\nF 1 "GND" H 0 0 50  0000 C CNN\n$EndComp\n';
		const label = "Values in the schematic that the BOM does not mention";

		it("shows the values of the schematic that the BOM does not mention", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv", "k.kicad_pcb", "k.sch"],
				texts: { "bom.csv": "Part\n10k resistor\n", "k.sch": legacy },
			});
			expect(evidenceOf(outcome, label)?.value).toBe("100nF");
		});

		it("does not read Eagle's XML schematic, which is also a .sch", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv", "k.kicad_pcb", "k.sch"],
				texts: {
					"bom.csv": "Part\n10k resistor\n",
					"k.sch": '<?xml version="1.0"?><eagle></eagle>',
				},
			});
			expect(evidenceOf(outcome, label)?.value).toBe(
				"no KiCad schematic was read",
			);
		});

		it("is not read in a project with an Eagle board and no .kicad_pcb", () => {
			const outcome = run("HW-BOM-ALL", {
				paths: ["bom.csv", "k.brd", "k.sch"],
				texts: { "bom.csv": "Part\n10k resistor\n", "k.sch": legacy },
			});
			expect(evidenceOf(outcome, label)?.value).toBe(
				"no KiCad schematic was read",
			);
		});
	});

	it("says so when the schematic holds no values it can read", () => {
		const outcome = run("HW-BOM-ALL", {
			paths: ["bom.csv", "board.kicad_sch"],
			texts: {
				"bom.csv": "Part\n10k resistor\n",
				"board.kicad_sch": "(kicad_sch)",
			},
		});
		expect(
			evidenceOf(
				outcome,
				"Values in the schematic that the BOM does not mention",
			)?.value,
		).toBe("the schematic holds no part values that could be read");
	});

	it("says there is nothing else when nothing turned up", () => {
		const outcome = run("HW-BOM-ALL", {
			paths: ["bom.csv"],
			texts: { "bom.csv": "Part\nXIAO RP2040\n" },
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"nothing else was found that it leaves out",
			),
		});
	});

	it("steps aside with no BOM, and is unavailable for one that cannot be read", () => {
		expect(run("HW-BOM-ALL", {}).kind).toBe("notApplicable");
		expect(
			run("HW-BOM-ALL", {
				paths: ["bom.csv"],
				hardwareFailed: { reason: "timeout" },
			}).kind,
		).toBe("unavailable");
	});
});
