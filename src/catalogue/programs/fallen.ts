import type { ProgramPack } from "../../model/program.ts";
import {
	csvBom,
	gerberFiles,
	kicadProject,
	stepFiles,
} from "./hardware-files.ts";

export const fallen: ProgramPack = {
	id: "fallen",
	name: "Fallen",
	page: "https://fallen.hackclub.com/docs/submitting",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-FALLEN-1",
			title: "STEP files of the parts you modelled",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: stepFiles },
			fix: "Export a .STEP file for each part you modelled (Fusion 360, FreeCAD and Onshape can all do it) and commit them, so that a reviewer can open your model without your CAD program.",
			says: "STEP Files (.step) for each part you've modeled",
		},
		{
			id: "PROG-FALLEN-2",
			title: "The source file of the CAD assembly",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: ["*.f3d", "*.fcstd"] },
			fix: "Commit the source file of your CAD assembly, electronics included: an .f3d file from Fusion 360 or an .FCStd file from FreeCAD. If you use Onshape, put the link to your project in the README and tell the reviewer, since a link cannot be seen from the repository.",
			says: "The source project assembly file (.f3d, .FCStd, or a link to Onshape), including electronics",
		},
		{
			id: "PROG-FALLEN-3",
			title: "The Gerber files of the board",
			level: "recommended",
			appliesTo: ["hardware"],
			condition: kicadProject,
			predicate: { kind: "filesPresent", globs: gerberFiles },
			fix: "Export the Gerber files of your board from KiCad and commit them beside the .kicad_pro, .kicad_sch and .kicad_pcb files, zipped as gerbers.zip if you can.",
			says: "For KiCad that includes at least .kicad_pro, .kicad_sch, .kicad_pcb, .kicad_prl and gerbers.zip",
		},
		{
			id: "PROG-FALLEN-4",
			title: "The bill of materials is a CSV file",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: csvBom },
			fix: "Save your bill of materials as a .csv file (BOM.csv) with one row for every part and a link to where to buy it. List parts you already own too, and say so in their row.",
			says: "A Bill of Materials (BOM) as a .csv, with a link to each item (even if you already own the item - mention it!).",
		},
		{
			id: "PROG-FALLEN-5",
			title: "The README shows screenshots of the project",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "readmeImagesAtLeast", count: 1 },
			fix: "Add screenshots to your README: the full 3D assembly, the PCB, and the schematic or a wiring diagram. A 3D render is a nice extra.",
			says: "Screenshots of your project's: Full 3D assembly, PCB, Schematic or wiring diagram",
		},
	],
};
