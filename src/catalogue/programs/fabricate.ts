import type { ProgramPack } from "../../model/program.ts";
import {
	csvBom,
	gerberFiles,
	kicadProject,
	stepFiles,
} from "./hardware-files.ts";

export const fabricate: ProgramPack = {
	id: "fabricate",
	name: "Fabricate",
	page: "https://fabricate.hackclub.com/docs/submitting",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-FABRICATE-1",
			title: "The bill of materials is a CSV file",
			level: "required",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: csvBom },
			fix: "Save your bill of materials as a .csv file in the root of the repository (BOM.csv), with one row for every part and a link to its product page, and a total row at the bottom that includes shipping. If you keep it in a spreadsheet, export that as .csv too.",
			says: "a BOM, in CSV format in the root directory, WITH LINKS",
		},
		{
			id: "PROG-FABRICATE-2",
			title: "A .STEP file of the 3D CAD model",
			level: "required",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: stepFiles },
			fix: "Export your whole 3D model, electronics included, as a .STEP file and commit it beside the CAD source file (.f3d, or a link to your Onshape project). Fabricate does not approve a project without one.",
			says: "If you're missing a .STEP file with all of your electronics and CAD, your project will not be approved.",
		},
		{
			id: "PROG-FABRICATE-3",
			title: "The Gerber files of the board",
			level: "required",
			appliesTo: ["hardware"],
			condition: kicadProject,
			predicate: { kind: "filesPresent", globs: gerberFiles },
			fix: "Export the Gerber files of your board from KiCad and commit them beside the .kicad_pro, .kicad_sch and .kicad_pcb files, zipped as gerbers.zip if you can.",
			says: "the source files for your PCB, if you have one (.kicadpro, .kicadsch, gerbers.zip, etc)",
		},
		{
			id: "PROG-FABRICATE-4",
			title: "The README has a bill of materials",
			level: "required",
			appliesTo: ["hardware"],
			predicate: {
				kind: "readmeSection",
				words: ["bom", "bill of materials"],
			},
			fix: "Add a heading called BOM (or Bill of Materials) at the end of your README and put the list of parts under it as a table: the part, the quantity, the price and a link to where to buy it.",
			says: "A BOM in table format at the end of the README",
		},
		{
			id: "PROG-FABRICATE-5",
			title: "The README shows pictures of the project",
			level: "required",
			appliesTo: ["hardware"],
			predicate: { kind: "readmeImagesAtLeast", count: 1 },
			fix: "Add pictures to your README: a screenshot of the full 3D model, one of the PCB design and the schematic if you have a PCB, and a wiring diagram for any wiring that is not on the PCB.",
			says: "PICTURES OF YOUR PROJECT",
		},
	],
};
