import type { ProgramPack } from "../../model/program.ts";
import {
	csvBom,
	gerberFiles,
	kicadProject,
	stepFiles,
} from "./hardware-files.ts";

export const torque: ProgramPack = {
	id: "torque",
	name: "Torque",
	page: "https://torque.hackclub.com/docs/shipping/shipping-guidelines",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-TORQUE-1",
			title: "A STEP file of the full CAD assembly",
			level: "required",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: stepFiles },
			fix: "Export your full CAD assembly, motors and electronics included, as a .STEP file and commit it, with the source file of your CAD program beside it if you can.",
			says: "A full CAD assembly as .STEP (plus the source file if you can)",
		},
		{
			id: "PROG-TORQUE-2",
			title: "The Gerber files of the board",
			level: "required",
			appliesTo: ["hardware"],
			condition: kicadProject,
			predicate: { kind: "filesPresent", globs: gerberFiles },
			fix: "Export the Gerber files of your board from KiCad and commit them beside the KiCad project files, zipped as gerbers.zip if you can.",
			says: "PCB source files (KiCad project) and Gerbers, if you made a PCB",
		},
		{
			id: "PROG-TORQUE-3",
			title: "The bill of materials is a CSV file",
			level: "required",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: csvBom },
			fix: "Save your bill of materials as a .csv file (BOM.csv): one row for every part with why you need it, the quantity, the unit price and a link, and a total at the bottom that includes shipping and tax.",
			says: "List every part and material needed to build your project, stored as a .csv (plain text, works everywhere).",
		},
		{
			id: "PROG-TORQUE-4",
			title: "The README shows renders or photos of the design",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "readmeImagesAtLeast", count: 1 },
			fix: "Add renders or photos of your design to your README, and a wiring diagram or schematic if you have one: they make a review much faster.",
			says: "Renders or photos of the design",
		},
	],
};
