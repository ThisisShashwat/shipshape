// Synthetic: the trees are made by hand.
import { describe, expect, it } from "vitest";
import type { TreeFacts } from "../model/github.ts";
import { mentionsPcb, readPcb } from "./pcb.ts";
import { treeRoles } from "./tree.ts";

const treeOf = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({ path, type: "blob" as const })),
	truncated: false,
	empty: false,
});

const read = (paths: string[], mentioned = false) =>
	readPcb(treeRoles(treeOf(...paths)), mentioned);

describe("readPcb, KiCad", () => {
	it("is complete with the project, schematic and board", () => {
		expect(
			read(["board/a.kicad_pro", "board/a.kicad_sch", "board/a.kicad_pcb"]),
		).toEqual({
			inUse: true,
			reasons: ["a board file (board/a.kicad_pcb)"],
			tool: "KiCad",
			found: ["board/a.kicad_pro", "board/a.kicad_sch", "board/a.kicad_pcb"],
			missing: [],
			outputOnly: false,
			complete: true,
		});
	});

	it.each([
		[
			"the project file",
			["a.kicad_sch", "a.kicad_pcb"],
			"a project file (.kicad_pro)",
		],
		[
			"the schematic",
			["a.kicad_pro", "a.kicad_pcb"],
			"a schematic (.kicad_sch)",
		],
		[
			"the board",
			["a.kicad_pro", "a.kicad_sch", "a.pdf"],
			"a board (.kicad_pcb)",
		],
	])("names %s when it is missing", (_, paths, missing) => {
		const reading = read(paths, true);
		expect(reading).toMatchObject({
			tool: "KiCad",
			missing: [missing],
			complete: false,
		});
	});

	it("counts KiCad 5's .pro and .sch next to a .kicad_pcb as a complete project", () => {
		expect(
			read(["interphase.kicad_pcb", "interphase.pro", "interphase.sch"]),
		).toMatchObject({ tool: "KiCad", missing: [], complete: true });
	});
});

describe("readPcb, other tools", () => {
	it("reads Eagle's schematic and board", () => {
		expect(read(["main.sch", "main.brd"])).toMatchObject({
			tool: "Eagle",
			complete: true,
		});
		expect(read(["main.brd"])).toMatchObject({
			tool: "Eagle",
			missing: ["a schematic (.sch)"],
			complete: false,
		});
	});

	it("reads Altium's schematic and board", () => {
		expect(read(["A.SchDoc", "A.PcbDoc"])).toMatchObject({
			tool: "Altium",
			complete: true,
		});
		expect(read(["A.PcbDoc"])).toMatchObject({
			tool: "Altium",
			missing: ["a schematic (.SchDoc)"],
		});
	});

	it("takes an EasyEDA export as the whole project", () => {
		expect(read(["project.epro"])).toMatchObject({
			inUse: true,
			tool: "EasyEDA",
			complete: true,
		});
	});

	describe("EasyEDA Pro 3's project folder", () => {
		// The shape of a real keyboard project: a small project file, the board and one file a sheet.
		const project = "hardware/KB84/KB84.eprj3";
		const board = "hardware/KB84/pcb/PCB1.epcb2";
		const sheet = "hardware/KB84/sch/Keyboard/P01_USB.esch2";
		const folder = [
			project,
			board,
			sheet,
			"hardware/KB84/sch/Keyboard/P02_POWER.esch2",
		];

		it("is complete with the project file, a schematic and the board", () => {
			expect(read(folder)).toEqual({
				inUse: true,
				reasons: ["a board file (hardware/KB84/pcb/PCB1.epcb2)"],
				tool: "EasyEDA",
				found: [
					"hardware/KB84/KB84.eprj3",
					"hardware/KB84/sch/Keyboard/P01_USB.esch2",
					"hardware/KB84/pcb/PCB1.epcb2",
				],
				missing: [],
				outputOnly: false,
				complete: true,
			});
		});

		it.each([
			["the project file", [board, sheet], "a project file (.eprj3)"],
			["the schematic", [project, board], "a schematic (.esch2)"],
			["the board", [project, sheet], "a board (.epcb2)"],
		])("names %s when it is missing", (_, paths, missing) => {
			expect(read(paths, true)).toMatchObject({
				tool: "EasyEDA",
				missing: [missing],
				complete: false,
			});
		});

		it("is not made incomplete by a whole export beside it", () => {
			expect(read(["a.epro2", "a.eprj3"])).toMatchObject({
				tool: "EasyEDA",
				complete: true,
				found: ["a.epro2"],
			});
		});

		it("is not the Gerber output of a project that only has Gerber files", () => {
			expect(
				read(["gerber/top.gtl", "hardware/KB84/KB84.eprj3"], true),
			).toMatchObject({ outputOnly: false, complete: false });
		});
	});

	describe("EasyEDA's export of single documents", () => {
		const board = "PCB_PCB_TerraLink-Baseboard_2026-09-13.json";
		const schematic = "SCH_TerraLink-Baseboard_2026-09-13.json";

		it("is complete with a schematic and a board", () => {
			expect(read([board, schematic, "Gerber.zip"])).toMatchObject({
				tool: "EasyEDA",
				found: [schematic, board],
				missing: [],
				complete: true,
			});
		});

		it("names the schematic when only the board was exported, as in a real project with Gerbers and a BOM picture", () => {
			expect(read([board, "Gerber.zip", "BOM.png"])).toMatchObject({
				inUse: true,
				tool: "EasyEDA",
				missing: ["a schematic export (SCH_<name>_<date>.json)"],
				outputOnly: false,
				complete: false,
			});
		});

		it("does not take a schematic alone for a board", () => {
			const reading = read([schematic]);
			expect(reading.inUse).toBe(false);
		});
	});

	it("does not take a Qt .pro file for a PCB", () => {
		const reading = read(["app.pro", "main.cpp"], true);
		expect(reading).toMatchObject({ found: [], complete: false });
		expect(reading.tool).toBeUndefined();
	});

	it("does not take a lone .sch for KiCad, and still reads it as Eagle's", () => {
		expect(read(["main.sch"], true)).toMatchObject({
			tool: "Eagle",
			missing: ["a board (.brd)"],
		});
	});
});

describe("readPcb, what is in use", () => {
	it("says Gerber files alone are not the project", () => {
		const reading = read(["gerbers/top.gtl", "gerbers/bottom.gbl"]);
		expect(reading).toMatchObject({
			inUse: true,
			reasons: ["Gerber or drill files"],
			outputOnly: true,
			complete: false,
			found: [],
		});
		expect(reading.tool).toBeUndefined();
	});

	it("keeps Gerber files beside a project out of the way", () => {
		expect(
			read(["a.kicad_pro", "a.kicad_sch", "a.kicad_pcb", "gerbers/top.gtl"]),
		).toMatchObject({ outputOnly: false, complete: true });
	});

	it("is in use when only the README says so, with nothing found", () => {
		expect(read(["README.md", "code.py"], true)).toEqual({
			inUse: true,
			reasons: ["the README or the BOM mentions a PCB"],
			found: [],
			missing: [],
			outputOnly: false,
			complete: false,
		});
	});

	it("is not in use with only a schematic and no mention", () => {
		expect(read(["a.kicad_sch"])).toMatchObject({ inUse: false });
	});

	it("picks the shallowest file of a part", () => {
		expect(
			read(["old/v1/a.kicad_pcb", "a.kicad_pcb", "a.kicad_pro", "a.kicad_sch"])
				.found,
		).toEqual(["a.kicad_pro", "a.kicad_sch", "a.kicad_pcb"]);
	});
});

describe("mentionsPcb", () => {
	it.each([
		"This keyboard has a custom PCB.",
		"Order the PCBs from a fab.",
		"The printed circuit board is two layers.",
		"Gerber files are in /fab",
		"## PCB",
	])("finds a PCB in %j", (text) => {
		expect(mentionsPcb(text)).toBe(true);
	});

	it.each([
		"No PCB is needed.",
		"It is wired without a PCB.",
		"There is no custom PCB, it is hand-wired.",
		"A non PCB build.",
		"Ordered from PCBWay.",
		"Nothing here.",
	])("does not find one in %j", (text) => {
		expect(mentionsPcb(text)).toBe(false);
	});
});
