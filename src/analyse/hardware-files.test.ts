// Synthetic: the trees are made by hand.
import { describe, expect, it } from "vitest";
import type { TreeFacts } from "../model/github.ts";
import { hardwareFilesToRead } from "./hardware-files.ts";

const treeOf = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({ path, type: "blob" as const })),
	truncated: false,
	empty: false,
});

const files = (...paths: string[]) => hardwareFilesToRead(treeOf(...paths));

describe("hardwareFilesToRead", () => {
	it("reads the bill of materials, shallowest first, at most two", () => {
		expect(
			files("docs/bom.md", "BOM.csv", "hardware/v1/bom.csv", "parts.txt").read,
		).toEqual(["BOM.csv", "parts.txt"]);
	});

	it("lists a spreadsheet apart, to be read as bytes, and counts it among the two bills of materials", () => {
		expect(files("bom.xlsx", "bom.csv")).toEqual({
			read: ["bom.csv"],
			spreadsheets: ["bom.xlsx"],
		});
		expect(files("BOM.xlsx")).toEqual({
			read: [],
			spreadsheets: ["BOM.xlsx"],
		});
		expect(files("BOM.xlsx", "docs/bom.md", "docs/parts.csv")).toEqual({
			read: ["docs/bom.md"],
			spreadsheets: ["BOM.xlsx"],
		});
	});

	it("reads one KiCad schematic, the shallowest", () => {
		expect(
			files("a/b/old.kicad_sch", "main.kicad_sch", "sheet2.kicad_sch").read,
		).toEqual(["main.kicad_sch"]);
	});

	it("reads a KiCad 5 schematic (a .sch) in a project that has a .kicad_pcb board", () => {
		expect(
			files("k.pro", "k.sch", "k.kicad_pcb", "sub/part.sch", "README.md").read,
		).toEqual(["k.sch"]);
	});

	it("prefers a .kicad_sch to a .sch, and reads no .sch beside an Eagle board", () => {
		expect(files("a.kicad_pcb", "a.sch", "a.kicad_sch").read).toEqual([
			"a.kicad_sch",
		]);
		expect(files("board.brd", "board.sch").read).toEqual([]);
		expect(files("lonely.sch").read).toEqual([]);
	});

	it("reads a few source files when nothing is plainly firmware, the program's first file first", () => {
		expect(
			files(
				"src/util.c",
				"src/main.c",
				"src/deep/x.cpp",
				"lib.rs",
				"main.py",
				"README.md",
			).read,
		).toEqual(["lib.rs", "main.py", "src/main.c"]);
	});

	it("reads only the firmware files when the repository has firmware that is plainly firmware, for the parts they name", () => {
		expect(files("fw/fw.ino", "src/main.c").read).toEqual(["fw/fw.ino"]);
		expect(files("keymaps/default/keymap.c", "main.c").read).toEqual([
			"keymaps/default/keymap.c",
		]);
		expect(files("firmware/code.py", "boot.py", "lib/x.py").read).toEqual([
			"boot.py",
			"firmware/code.py",
		]);
	});

	it("reads the program files beside a firmware setting that is not a program", () => {
		expect(
			files("platformio.ini", "src/main.cpp", "src/util.cpp").read,
		).toEqual(["src/main.cpp", "src/util.cpp"]);
		expect(files("config/board.keymap", "main.py").read).toEqual(["main.py"]);
	});

	it("reads at most three firmware files, the program's first file first", () => {
		expect(
			files("a.ino", "b.ino", "c.ino", "d.ino", "sub/main.ino").read,
		).toEqual(["a.ino", "b.ino", "c.ino"]);
	});

	it("leaves out folders of other people's code", () => {
		expect(files("vendor/lib/main.c", "node_modules/x/main.c").read).toEqual(
			[],
		);
	});

	it("reads nothing from a tree with none of these files", () => {
		expect(files("README.md", "case.stl")).toEqual({
			read: [],
			spreadsheets: [],
		});
	});
});
