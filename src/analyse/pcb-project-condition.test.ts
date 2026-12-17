// The condition of the Gerber rules (`pcbProject`) is a list of globs, and the PCB roles of
// `catalogue/roles.ts` are regular expressions: these tests keep them saying the same.
import { describe, expect, it } from "vitest";
import {
	kicadProject,
	pcbProject,
} from "../catalogue/programs/hardware-files.ts";
import { type FileRole, pcbProjectRoles } from "../catalogue/roles.ts";
import { matchingPaths } from "./glob.ts";
import { treeRoles } from "./tree.ts";

// One file of each PCB role, as an editor writes it (synthetic names).
const boardFiles: Record<string, string> = {
	"pcb-kicad-project": "board.kicad_pro",
	"pcb-kicad-schematic": "board.kicad_sch",
	"pcb-kicad-board": "board.kicad_pcb",
	"pcb-eagle-schematic": "board.sch",
	"pcb-eagle-board": "board.brd",
	"pcb-altium-schematic": "Board.SchDoc",
	"pcb-altium-board": "Board.PcbDoc",
	"pcb-easyeda": "pcb/Board.eprj2",
	"pcb-easyeda-project": "Board.eprj3",
	"pcb-easyeda-schematic": "sch/Main/Sheet1.esch2",
	"pcb-easyeda-board": "pcb/PCB1.epcb2",
	"pcb-easyeda-schematic-export": "exports/sch_Main_2026-12-01.json",
	"pcb-easyeda-board-export": "exports/pcb_Board_2026-12-01.json",
};

const tree = (...paths: string[]) => ({
	entries: paths.map((path) => ({ path, type: "blob" as const })),
	truncated: false,
	empty: false,
});

const globs =
	pcbProject.predicate.kind === "filesPresent"
		? pcbProject.predicate.globs
		: [];

describe("pcbProject", () => {
	it("has a sample file for each PCB role, and no other", () => {
		expect(Object.keys(boardFiles).sort()).toEqual([...pcbProjectRoles].sort());
	});

	it.each(Object.entries(boardFiles))(
		"%s: %s is a PCB project by its role and by the condition",
		(role, path) => {
			expect(treeRoles(tree(path)).roles["pcb-project"]).toEqual([path]);
			expect(treeRoles(tree(path)).roles[role as FileRole]).toEqual([path]);
			expect(matchingPaths(globs, [path])).toEqual([path]);
		},
	);

	it.each([
		["EasyEDA's project", "Board.eprj"],
		["EasyEDA's export", "Board.epro"],
		["EasyEDA Pro 2's export", "Board.epro2"],
	])("%s is a PCB project by its role and by the condition", (_, path) => {
		expect(treeRoles(tree(path)).roles["pcb-project"]).toEqual([path]);
		expect(matchingPaths(globs, [path])).toEqual([path]);
	});

	it.each([
		["KiCad's old project file, which is also a Qt project", "app.pro"],
		["a JSON file named for a board with no day", "pcb_plan.json"],
		["a CSV file", "BOM.csv"],
		["Gerber files", "gerbers.zip"],
		["a STEP file", "cad/case.step"],
	])("%s is no PCB project, by its role or by the condition", (_, path) => {
		expect(treeRoles(tree(path)).roles["pcb-project"]).toBeUndefined();
		expect(matchingPaths(globs, [path])).toEqual([]);
	});

	it("says in a sentence what it is", () => {
		expect(pcbProject.describes).toBe(
			"a PCB project (KiCad, EasyEDA, Eagle or Altium)",
		);
	});
});

describe("kicadProject", () => {
	it("is the three files KiCad writes, and not a board of another editor", () => {
		expect(kicadProject.predicate).toEqual({
			kind: "filesPresent",
			globs: ["*.kicad_pro", "*.kicad_sch", "*.kicad_pcb"],
		});
	});
});
