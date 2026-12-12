import {
	boardPythonPatterns,
	constantPrefixes,
	electronicsWords,
	firmwareLanguages,
	firmwarePartWords,
	keyboardWords,
	mcuSdkPatterns,
	offBoardParts,
	pinNumberDigits,
	pinPrefixes,
	printedWords,
	programmableParts,
	wiringWords,
} from "../catalogue/hardware-words.ts";
import { cadDisallowed, cadSuggested } from "../catalogue/hosts.ts";
import type { Why } from "../model/fact.ts";
import type { FileTexts } from "../model/github.ts";
import type { ReadmeImage, ReadmeLink } from "../model/readme.ts";
import { findHostEntry } from "./host.ts";
import type { TreeRoles } from "./tree.ts";
import { fold, foldedTermsIn, termsIn } from "./words.ts";

/** Programmable parts the text names. A keyboard or a pad counts only with a PCB: a case has no firmware. */
export function programmableTerms(text: string, pcbInUse: boolean): string[] {
	return [
		...foldedTermsIn(text, programmableParts),
		...(pcbInUse ? foldedTermsIn(text, keyboardWords) : []),
	];
}

export const electronicsTerms = (text: string): string[] =>
	foldedTermsIn(text, electronicsWords);

export const printedTerms = (text: string): string[] =>
	foldedTermsIn(text, printedWords);

export const offBoardTerms = (text: string): string[] =>
	foldedTermsIn(text, offBoardParts);

/** Parts the README names (a chip, a battery, a display) that the bill of materials does not. */
export function partsNotInBom(readmeText: string, bomText: string): string[] {
	const named = foldedTermsIn(
		readmeText,
		[...programmableParts, ...offBoardParts].filter(
			(term) => !firmwareLanguages.includes(term),
		),
	);
	const listed = new Set(foldedTermsIn(bomText, named));
	return named.filter((term) => !listed.has(term));
}

/** A name of two or more capitals and a number (`SSD1306`, `DHT22`, `WS2812B`, `HC-SR04`), set off from other letters and digits by anything else, an underscore of `Adafruit_SSD1306` included. */
const partNumber =
	/(?<![A-Za-z0-9])(?:[A-Z]{1,3}-)?[A-Z]{2,6}-?\d{2,5}[A-Z]{0,2}(?![A-Za-z0-9])/g;

/** Whether a name of capitals and a number is a part, and not a pin, a peripheral, a button or a constant. */
function isPartNumber(name: string): boolean {
	const [, letters = "", digits = ""] = /^([A-Z]+)-?(\d+)/.exec(name) ?? [];
	if (constantPrefixes.includes(letters)) return false;
	return !(pinPrefixes.includes(letters) && digits.length <= pinNumberDigits);
}

/**
 * The parts a firmware source names, each once, in the order they come: part numbers (a display, a
 * sensor, a driver chip, the board's own chip) and the words of `firmwarePartWords` ("OLED",
 * "servo"). A pin, a peripheral and a constant are not parts.
 */
export function partsInFirmware(text: string): string[] {
	const numbers = (text.match(partNumber) ?? []).filter(isPartNumber);
	const words = foldedTermsIn(text, firmwarePartWords);
	const seen = new Set<string>();
	return [...numbers, ...words].filter((name) => {
		const key = name.toLowerCase();
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

// Files by role

export const meshFiles = (roles: TreeRoles): string[] => roles.roles.mesh ?? [];

/** Files a model can be edited in (CAD, OpenSCAD, Blender). */
export const modelSources = (roles: TreeRoles): string[] =>
	roles.roles["model-source"] ?? [];

/** Editable CAD files, Blender's apart: Blender alone does not make a model technical. */
export const cadSources = (roles: TreeRoles): string[] =>
	modelSources(roles).filter((path) => !path.toLowerCase().endsWith(".blend"));

/** Every file that makes a model: meshes and the sources they are made from. */
export const modelFiles = (roles: TreeRoles): string[] => [
	...meshFiles(roles),
	...modelSources(roles),
];

// Links and pictures

function urlOf(link: ReadmeLink): URL | undefined {
	try {
		return new URL(link.url);
	} catch {
		return undefined;
	}
}

/** The links of a README to CAD the guidelines suggest (Onshape, Fusion) and to CAD they do not accept (Tinkercad). */
export function cadLinks(links: readonly ReadmeLink[]): {
	suggested: ReadmeLink[];
	disallowed: ReadmeLink[];
} {
	const on = (list: typeof cadSuggested) =>
		links.filter((link) => {
			const url = urlOf(link);
			return (
				url !== undefined &&
				findHostEntry({ host: url.hostname, path: url.pathname }, list) !==
					undefined
			);
		});
	return { suggested: on(cadSuggested), disallowed: on(cadDisallowed) };
}

/** Pictures of the README whose name or description says they show how the parts connect. */
export const wiringImages = (images: readonly ReadmeImage[]): ReadmeImage[] =>
	images.filter(
		(image) =>
			!image.badge &&
			termsIn(`${image.src} ${image.alt}`, wiringWords).length > 0,
	);

// A KiCad schematic

/** The text with the `(lib_symbols ...)` block taken out: it holds every library symbol, not what the board uses. */
function withoutLibrary(text: string): string {
	const start = text.indexOf("(lib_symbols");
	if (start < 0) return text;
	let depth = 0;
	let quoted = false;
	for (let at = start; at < text.length; at++) {
		const char = text[at];
		if (quoted) {
			if (char === "\\") at++;
			else if (char === '"') quoted = false;
		} else if (char === '"') quoted = true;
		else if (char === "(") depth++;
		else if (char === ")" && --depth === 0) {
			return text.slice(0, start) + text.slice(at + 1);
		}
	}
	return text.slice(0, start);
}

const instancePattern =
	/\(property "Reference" "([^"]*)"[\s\S]*?\(property "Value" "([^"]*)"/g;

/**
 * A KiCad 4 or 5 schematic, which is a line format and begins with this line. Eagle also names its
 * schematics `.sch`, but writes XML, so the name alone does not tell.
 */
export const isLegacySchematic = (text: string): boolean =>
	text.startsWith("EESchema Schematic File Version");

/** One part of a KiCad 5 schematic: `F 0` is its reference, `F 1` its value, in a `$Comp` block. */
const legacyPattern =
	/^\$Comp\b[\s\S]*?^F 0 "([^"]*)"[\s\S]*?^F 1 "([^"]*)"[\s\S]*?^\$EndComp/gm;

/** The distinct values of the parts a KiCad schematic uses ("10k", "100nF", "XIAO-RP2040-DIP"), power symbols and flags left out. */
export function schematicValues(text: string): string[] {
	const instances = isLegacySchematic(text)
		? text.matchAll(legacyPattern)
		: withoutLibrary(text).matchAll(instancePattern);
	const found = [...instances]
		.filter(([, reference]) => !reference?.startsWith("#"))
		.map(([, , value]) => value?.trim() ?? "")
		.filter((value) => value !== "" && value !== "~");
	return [...new Set(found)];
}

/** The values the bill of materials does not mention: a value is mentioned when any of its words is in the BOM. */
export function valuesNotInBom(
	values: readonly string[],
	bomText: string,
): string[] {
	const bom = new Set(fold(bomText).split(" "));
	return values.filter(
		(value) =>
			!fold(value)
				.split(" ")
				.some((word) => bom.has(word)),
	);
}

// Firmware

export type FirmwareReading = {
	/** Source files that are firmware. */
	source: string[];
	/** Built firmware (UF2, HEX, BIN, ELF): not its source. */
	compiled: string[];
	/** Why a source file that had to be read could not be. */
	unread?: Why;
};

const programExtensions = ["c", "cc", "cpp", "h", "hpp", "rs"];

const extensionOf = (path: string): string =>
	path.slice(path.lastIndexOf(".") + 1).toLowerCase();

/** Whether a file the rules read is a program for a board, by what it includes or imports. */
function runsOnBoard(path: string, text: string, namesBoardPython: boolean) {
	if (programExtensions.includes(extensionOf(path))) {
		return mcuSdkPatterns.some((pattern) => pattern.test(text));
	}
	return (
		namesBoardPython ||
		boardPythonPatterns.some((pattern) => pattern.test(text))
	);
}

/**
 * The firmware a repository holds. Files that are plainly firmware (a sketch, a PlatformIO project,
 * QMK, ZMK and KMK files, CircuitPython's `code.py`) count by name. A C, C++ or Rust file counts
 * when it includes a chip's SDK, and a `main.py` when it imports a board library or the README names
 * CircuitPython or MicroPython. `candidates` are the files that were to be read to tell;
 * `missing` is why none of the texts is there, when none is.
 */
export function readFirmware(
	roles: TreeRoles,
	candidates: readonly string[],
	texts: FileTexts,
	missing: Why | undefined,
	text: string,
): FirmwareReading {
	const namesBoardPython = foldedTermsIn(text, firmwareLanguages).length > 0;
	const source = [...(roles.roles.firmware ?? [])];
	let unread: Why | undefined;
	for (const path of candidates) {
		const file = texts[path];
		if (file?.ok) {
			if (runsOnBoard(path, file.text, namesBoardPython)) source.push(path);
		} else {
			unread ??= file?.why ?? missing;
		}
	}
	return {
		source,
		compiled: roles.roles["firmware-compiled"] ?? [],
		...(unread === undefined || source.length > 0 ? {} : { unread }),
	};
}
