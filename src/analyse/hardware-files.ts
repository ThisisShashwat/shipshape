import type { TreeFacts } from "../model/github.ts";
import { isIgnoredPath, type TreeRoles, treeRoles } from "./tree.ts";

/** The most bill-of-materials files read: a repository has one, and a second is a copy in another format. */
export const mostBomFiles = 2;
/** One schematic is enough to list the component values; a project's sheets share them. */
export const mostSchematics = 1;
/** The most source files read to tell whether a program is firmware. */
export const mostFirmwareSources = 3;

/** Which files the hardware rules read the text of, and which they cannot read at all. */
export type HardwareFiles = {
	/** Paths to fetch, in the order the rules prefer them. */
	read: string[];
	/** Paths that are named like something the rules read but are in a format shipshape cannot read, with what the format is. */
	unreadable: Record<string, string>;
};

const depth = (path: string): number => path.split("/").length;
const byDepth = (a: string, b: string): number =>
	depth(a) - depth(b) || a.localeCompare(b);

const extensionOf = (path: string): string =>
	path.slice(path.lastIndexOf(".") + 1).toLowerCase();

const baseOf = (path: string): string =>
	path.slice(path.lastIndexOf("/") + 1).toLowerCase();

/** Source files that may be firmware: C, C++ and Rust, and the MicroPython `main.py`. */
const firmwareExtensions = ["c", "cc", "cpp", "h", "hpp", "rs"];

/** The usual names of a program's first file come before the rest at the same depth. */
const startingFiles = ["main", "lib", "firmware", "app"];

function startsProgram(path: string): number {
	const stem = baseOf(path).replace(/\.[^.]+$/, "");
	return startingFiles.includes(stem) ? 0 : 1;
}

/** Shallowest first, then the files a program usually starts with, then by name. */
const byProgram = (a: string, b: string): number =>
	depth(a) - depth(b) ||
	startsProgram(a) - startsProgram(b) ||
	a.localeCompare(b);

/** The files of a program that name its parts: a sketch, a CircuitPython `code.py`, a QMK `keymap.c`. A `.keymap` or `platformio.ini` is a setting, not a program. */
const firmwareTextExtensions = [
	"ino",
	"py",
	"c",
	"cc",
	"cpp",
	"h",
	"hpp",
	"rs",
];

/** The files named like a bill of materials, the shallowest first. */
export const bomFilesOf = (roles: TreeRoles): string[] =>
	[...(roles.roles.bom ?? [])].sort(byDepth);

/**
 * The schematics a KiCad project has, the shallowest first: its `.kicad_sch` files, or else, in a
 * project that has a `.kicad_pcb` board (KiCad 4 and 5 use it too, and Eagle does not), its `.sch`
 * files, which KiCad 5 writes as lines. Whether a `.sch` really is one is told from its first line.
 */
export function schematicFilesOf(roles: TreeRoles): string[] {
	const modern = roles.roles["pcb-kicad-schematic"] ?? [];
	const legacy =
		(roles.roles["pcb-kicad-board"] ?? []).length > 0
			? (roles.roles["pcb-eagle-schematic"] ?? [])
			: [];
	return [...(modern.length > 0 ? modern : legacy)].sort(byDepth);
}

/**
 * The source files read to see whether they are firmware: none when the repository has firmware
 * that is plainly firmware (an Arduino sketch, a PlatformIO project, QMK or ZMK files).
 */
export function firmwareCandidates(
	tree: TreeFacts,
	roles: TreeRoles,
): string[] {
	// Firmware that is plainly firmware (an Arduino sketch, a PlatformIO project, QMK or ZMK files) needs no reading.
	if ((roles.roles.firmware ?? []).length > 0) return [];
	return programSources(tree, roles);
}

/**
 * The firmware source files that are read for the parts they name, up to `mostFirmwareSources`: the
 * ones that are plainly firmware by name (a sketch, `code.py`, `keymap.c`), or, when the firmware is
 * plainly firmware but is only a setting (a PlatformIO or devicetree file), the program files beside
 * it. Where nothing is plainly firmware, `firmwareCandidates` are read instead, and these are none.
 */
export function firmwareSources(tree: TreeFacts, roles: TreeRoles): string[] {
	const plain = roles.roles.firmware ?? [];
	const programs = plain.filter((path) =>
		firmwareTextExtensions.includes(extensionOf(path)),
	);
	if (programs.length > 0) {
		return programs.sort(byProgram).slice(0, mostFirmwareSources);
	}
	return plain.length > 0 ? programSources(tree, roles) : [];
}

/** C, C++ and Rust files and the MicroPython `main.py`, the program's first file first, up to `mostFirmwareSources`. */
function programSources(tree: TreeFacts, roles: TreeRoles): string[] {
	const sources = tree.entries
		.filter(
			(entry) =>
				entry.type === "blob" &&
				!isIgnoredPath(entry.path) &&
				firmwareExtensions.includes(extensionOf(entry.path)),
		)
		.map((entry) => entry.path);
	return [...sources, ...(roles.roles["main-script"] ?? [])]
		.sort(byProgram)
		.slice(0, mostFirmwareSources);
}

/**
 * The files of a repository the hardware rules need the text of: the bill of materials (a
 * spreadsheet is named, not read), one KiCad schematic (version 6 or 5) for the component values,
 * and a few source files: when the repository has no firmware that is plainly firmware, C, C++,
 * Rust or MicroPython files to see whether they are, and when it has, those files for the parts
 * they name. Chosen from the tree alone: the shallowest first.
 */
export function hardwareFilesToRead(tree: TreeFacts): HardwareFiles {
	const roles = treeRoles(tree);
	const boms = bomFilesOf(roles);
	const spreadsheets = boms.filter((path) => extensionOf(path) === "xlsx");
	const readableBoms = boms
		.filter((path) => extensionOf(path) !== "xlsx")
		.slice(0, mostBomFiles);
	const schematics = schematicFilesOf(roles).slice(0, mostSchematics);
	return {
		read: [
			...readableBoms,
			...schematics,
			...firmwareCandidates(tree, roles),
			...firmwareSources(tree, roles),
		],
		unreadable: Object.fromEntries(
			spreadsheets.map((path) => [path, "a spreadsheet (.xlsx)"]),
		),
	};
}
