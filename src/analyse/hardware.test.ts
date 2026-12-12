// Synthetic: the trees, schematics and texts are written by hand for the case they test.
import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import type { FileTexts, TreeFacts } from "../model/github.ts";
import type { ReadmeImage, ReadmeLink } from "../model/readme.ts";
import {
	cadLinks,
	cadSources,
	isLegacySchematic,
	modelFiles,
	offBoardTerms,
	partsInFirmware,
	partsNotInBom,
	printedTerms,
	programmableTerms,
	readFirmware,
	schematicValues,
	valuesNotInBom,
	wiringImages,
} from "./hardware.ts";
import { treeRoles } from "./tree.ts";
import { foldedTermsIn } from "./words.ts";

const rolesOf = (...paths: string[]) =>
	treeRoles({
		entries: paths.map((path) => ({ path, type: "blob" as const })),
		truncated: false,
		empty: false,
	} satisfies TreeFacts);

describe("words, singular or plural", () => {
	it("finds a term whichever way it is written", () => {
		expect(
			foldedTermsIn("Two LEDs and a battery", ["led", "batteries"]),
		).toEqual(["led", "batteries"]);
		expect(foldedTermsIn("AAA batteries", ["battery", "display"])).toEqual([
			"battery",
		]);
	});

	it("finds whole words only", () => {
		expect(foldedTermsIn("a picoseconds counter", ["pico"])).toEqual([]);
		expect(foldedTermsIn("Raspberry Pi Pico W", ["pico"])).toEqual(["pico"]);
	});
});

describe("what the text says about the project", () => {
	it("names a programmable part, and a keyboard only with a PCB", () => {
		expect(programmableTerms("Built on a Seeed XIAO RP2040.", false)).toEqual([
			"rp2040",
			"xiao",
		]);
		expect(programmableTerms("A 3D-printed keyboard case", false)).toEqual([]);
		expect(programmableTerms("A split keyboard", true)).toEqual(["keyboard"]);
	});

	it("names printed parts but not a bare case", () => {
		expect(printedTerms("The 3D-printed enclosure holds it")).toEqual([
			"3d printed",
			"enclosure",
		]);
		expect(printedTerms("In that case, use the other one.")).toEqual([]);
	});

	it("names parts that are wired on", () => {
		expect(offBoardTerms("1x LiPo battery, OLED display")).toEqual([
			"battery",
			"lipo",
			"display",
			"oled",
		]);
	});

	it("lists the parts the README names that the BOM does not", () => {
		expect(
			partsNotInBom(
				"It runs on an RP2040 and has a battery and an OLED display.",
				"Part\nRP2040 chip\nOLED display\n",
			),
		).toEqual(["battery"]);
	});

	it("does not take the firmware's language for a part", () => {
		expect(
			partsNotInBom(
				"The code is CircuitPython and MicroPython.",
				"XIAO RP2040",
			),
		).toEqual([]);
	});

	it("counts a BOM that says batteries as naming the battery", () => {
		expect(partsNotInBom("It has a battery.", "AA batteries x2")).toEqual([]);
	});
});

describe("model files", () => {
	const roles = rolesOf(
		"case/case.stl",
		"case/case.step",
		"art/figure.blend",
		"docs/photo.jpg",
	);

	it("lists meshes and sources, and CAD without Blender", () => {
		expect(modelFiles(roles)).toEqual([
			"case/case.stl",
			"case/case.step",
			"art/figure.blend",
		]);
		expect(cadSources(roles)).toEqual(["case/case.step"]);
		expect(cadSources(rolesOf("art/figure.blend"))).toEqual([]);
	});
});

const link = (url: string): ReadmeLink => ({ url, text: "", bare: false });
const image = (src: string, alt = "", badge = false): ReadmeImage => ({
	src,
	alt,
	badge,
	html: false,
});

describe("cadLinks", () => {
	it("sorts links to suggested CAD from links to CAD that is not accepted", () => {
		const found = cadLinks([
			link("https://cad.onshape.com/documents/abc"),
			link("https://a360.co/3xyz"),
			link("https://gallery.autodesk.com/fusion360/projects/abc"),
			link("https://www.autodesk.com/products/fusion-360"),
			link("https://www.tinkercad.com/things/abc"),
			link("https://github.com/o/r"),
			link("not a link"),
		]);
		expect(found.suggested.map((entry) => entry.url)).toEqual([
			"https://cad.onshape.com/documents/abc",
			"https://a360.co/3xyz",
			"https://gallery.autodesk.com/fusion360/projects/abc",
		]);
		expect(found.disallowed.map((entry) => entry.url)).toEqual([
			"https://www.tinkercad.com/things/abc",
		]);
	});
});

describe("wiringImages", () => {
	it("finds a picture named or described as a wiring diagram", () => {
		expect(
			wiringImages([
				image("docs/wiring-diagram.png"),
				image("docs/photo.jpg", "Schematic of the board"),
				image("docs/build.jpg", "My build"),
				image("https://img.shields.io/badge/circuit-ok-green", "", true),
			]).map((entry) => entry.src),
		).toEqual(["docs/wiring-diagram.png", "docs/photo.jpg"]);
	});
});

const schematic = `(kicad_sch (version 20231120)
  (lib_symbols
    (symbol "Device:R" (property "Reference" "R" (at 0 0)) (property "Value" "R" (at 0 0))
      (symbol "R_0_1" (rectangle (start 0 0) (end 1 1))))
    (symbol "power:GND" (property "Reference" "#PWR" (at 0 0)) (property "Value" "GND" (at 0 0)))
  )
  (symbol (lib_id "Device:R") (at 50 50 0)
    (property "Reference" "R1" (at 0 0)) (property "Value" "10k" (at 0 0))
    (property "Footprint" "Resistor_SMD:R_0805_(2012Metric)" (at 0 0)))
  (symbol (lib_id "Device:R") (at 60 50 0)
    (property "Reference" "R2" (at 0 0)) (property "Value" "10k" (at 0 0)))
  (symbol (lib_id "power:GND") (at 50 60 0)
    (property "Reference" "#PWR01" (at 0 0)) (property "Value" "GND" (at 0 0)))
  (symbol (lib_id "MCU:XIAO") (at 80 50 0)
    (property "Reference" "U1" (at 0 0)) (property "Value" "XIAO-RP2040-DIP" (at 0 0)))
  (symbol (lib_id "Device:C") (at 90 50 0)
    (property "Reference" "C1" (at 0 0)) (property "Value" "~" (at 0 0)))
)`;

describe("schematicValues", () => {
	it("lists the distinct values of the parts used, not the library's or the power symbols'", () => {
		expect(schematicValues(schematic)).toEqual(["10k", "XIAO-RP2040-DIP"]);
	});

	it("reads a file with no library block", () => {
		expect(
			schematicValues(
				'(symbol (property "Reference" "D1") (property "Value" "1N4148"))',
			),
		).toEqual(["1N4148"]);
	});

	it("finds nothing in a file that is not a schematic", () => {
		expect(schematicValues("hello")).toEqual([]);
	});

	describe("a KiCad 5 schematic (synthetic, in the line format)", () => {
		const part = (reference: string, value: string) =>
			`$Comp\nL Device:X ${reference}\nU 1 1 5F3A1B2C\nP 3200 2100\nF 0 "${reference}" H 800 5700 50  0000 L CNN\nF 1 "${value}" H 800 5600 50  0000 L CNN\nF 2 "Resistor_SMD:R_0603" V 700 5660 50  0001 C CNN\n\t1    700  5600\n$EndComp\n`;
		const legacy = `EESchema Schematic File Version 2\nLIBS:power\nLIBS:device\n$Descr A4 11693 8268\n$EndDescr\n${part("R1", "10k")}${part("R2", "10k")}${part("#PWR01", "GND")}${part("U1", "MCP1640")}${part("C1", "~")}${part("C2", "4,7µF")}`;

		it("lists the distinct values, with the power symbols and empty values left out", () => {
			expect(schematicValues(legacy)).toEqual(["10k", "MCP1640", "4,7µF"]);
		});

		it("is told from Eagle's XML, which also names its schematic .sch", () => {
			expect(isLegacySchematic(legacy)).toBe(true);
			expect(isLegacySchematic('<?xml version="1.0"?><eagle></eagle>')).toBe(
				false,
			);
			expect(isLegacySchematic(schematic)).toBe(false);
			expect(schematicValues('<?xml version="1.0"?><eagle></eagle>')).toEqual(
				[],
			);
		});

		it("reads a file with Windows line endings", () => {
			expect(schematicValues(legacy.replace(/\n/g, "\r\n"))).toEqual([
				"10k",
				"MCP1640",
				"4,7µF",
			]);
		});

		it("finds nothing in a legacy file with no parts", () => {
			expect(
				schematicValues("EESchema Schematic File Version 2\n$EndSCHEMATC\n"),
			).toEqual([]);
		});
	});
});

describe("valuesNotInBom", () => {
	it("keeps the values no word of the BOM mentions", () => {
		expect(
			valuesNotInBom(
				["10k", "100nF", "XIAO-RP2040-DIP", "SW_Push"],
				"Seeed Studio XIAO RP2040\n10k resistor 0805\nPush button\n",
			),
		).toEqual(["100nF"]);
	});
});

describe("readFirmware", () => {
	const text = (body: string): FileTexts[string] => ({
		ok: true,
		text: body,
		truncated: false,
	});
	const gone: Why = { reason: "not-found" };

	it("counts files that are plainly firmware by name, and reads no text for them", () => {
		expect(
			readFirmware(
				rolesOf("fw/fw.ino", "platformio.ini"),
				[],
				{},
				undefined,
				"",
			),
		).toEqual({ source: ["fw/fw.ino", "platformio.ini"], compiled: [] });
	});

	it("counts a C file that includes a chip's SDK, and not one that does not", () => {
		const roles = rolesOf("src/main.c", "src/tool.c");
		const reading = readFirmware(
			roles,
			["src/main.c", "src/tool.c"],
			{
				"src/main.c": text('#include "pico/stdlib.h"\nint main() {}'),
				"src/tool.c": text("#include <stdio.h>\nint main() {}"),
			},
			undefined,
			"",
		);
		expect(reading.source).toEqual(["src/main.c"]);
	});

	it.each([
		["#include <Arduino.h>\nvoid setup() {}"],
		["#include <avr/io.h>"],
		["#include <zephyr/kernel.h>"],
		["#![no_std]\n#![no_main]"],
		["use embassy_rp::gpio::Output;"],
		["use rp2040_hal as hal;"],
	])("sees a board program in %j", (body) => {
		const path =
			body.startsWith("#!") || body.startsWith("use ")
				? "src/main.rs"
				: "src/main.cpp";
		expect(
			readFirmware(rolesOf(path), [path], { [path]: text(body) }, undefined, "")
				.source,
		).toEqual([path]);
	});

	it("counts a main.py that imports a board library, or when the README names MicroPython", () => {
		const roles = rolesOf("main.py");
		expect(
			readFirmware(
				roles,
				["main.py"],
				{ "main.py": text("import machine\n") },
				undefined,
				"",
			).source,
		).toEqual(["main.py"]);
		expect(
			readFirmware(
				roles,
				["main.py"],
				{ "main.py": text("print(1)") },
				undefined,
				"",
			).source,
		).toEqual([]);
		expect(
			readFirmware(
				roles,
				["main.py"],
				{ "main.py": text("print(1)") },
				undefined,
				"Flash MicroPython first.",
			).source,
		).toEqual(["main.py"]);
	});

	it("keeps built firmware apart from source", () => {
		expect(
			readFirmware(rolesOf("build/fw.uf2", "out.hex"), [], {}, undefined, ""),
		).toEqual({ source: [], compiled: ["build/fw.uf2", "out.hex"] });
	});

	it("says why a file could not be read, unless firmware was found anyway", () => {
		const roles = rolesOf("src/main.c", "src/b.c");
		expect(
			readFirmware(
				roles,
				["src/main.c"],
				{ "src/main.c": { ok: false, why: gone } },
				undefined,
				"",
			).unread,
		).toEqual(gone);
		expect(
			readFirmware(roles, ["src/main.c"], {}, { reason: "timeout" }, "").unread,
		).toEqual({ reason: "timeout" });
		expect(
			readFirmware(
				rolesOf("a.ino", "src/main.c"),
				["src/main.c"],
				{},
				{ reason: "timeout" },
				"",
			).unread,
		).toBeUndefined();
	});
});

describe("partsInFirmware", () => {
	it.each([
		[
			"a display driver in an include",
			"#include <Adafruit_SSD1306.h>",
			["SSD1306"],
		],
		["a sensor type", "#define DHTTYPE DHT22", ["DHT22"]],
		["an LED strip", "CRGB leds[8]; // WS2812B strip", ["WS2812B"]],
		["an inertial chip", "imu = MPU6050()", ["MPU6050"]],
		["a hyphen in the number", "sensor: HC-SR04", ["HC-SR04", "sensor"]],
		[
			"a word that names a part",
			"Servo servo;\nbuzzer.on();",
			["servo", "buzzer"],
		],
		["each part once", "oled OLED Oled SSD1306 SSD1306", ["SSD1306", "oled"]],
	])("finds %s", (_name, text, found) => {
		expect(partsInFirmware(text)).toEqual(found);
	});

	it.each([
		["a pin", "const int led = GPIO26; #define PIN13 13"],
		["an ADC channel and a button", "ADC12 SW1 BTN10 KEY12"],
		["a constant", "UTF8 SHA256 AES128 CRC32 RGB565"],
		["a name in lower case", "ssd1306 dht22"],
		["a name with a lower-case letter in front", "mySSD1306 dht22"],
		["a name that is mostly a number", "A1 B22"],
		["a board's own LED", "pinMode(LED_BUILTIN, OUTPUT); board.NEOPIXEL"],
		["nothing", ""],
	])("finds no part in %s", (_name, text) => {
		expect(partsInFirmware(text)).toEqual([]);
	});

	it("keeps a chip whose letters a pin also starts with, when its number is long", () => {
		expect(partsInFirmware("CH340 CH12 GP2040 GP15")).toEqual([
			"CH340",
			"GP2040",
		]);
	});
});
