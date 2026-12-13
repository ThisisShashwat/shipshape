import type { ProgramPack } from "../../model/program.ts";

const pcbSources = ["*.kicad_pro", "*.kicad_sch", "*.kicad_pcb"];

export const macondo: ProgramPack = {
	id: "macondo",
	name: "Macondo",
	page: "https://macondo.hackclub.com/docs/submitting-design",
	readOn: "2026-12-12",
	status: "ended",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-MACONDO-1",
			title: "The repository has topics",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "topicsAtLeast", count: 1 },
			fix: "Add a few topics to the repository (the gear beside About on its page), such as hardware, pcb or keyboard, so that people can find the project.",
			says: "Add topics on the repo page (e.g. `hardware`, `pcb`, `keyboard`) so the project is findable.",
			page: "https://macondo.hackclub.com/docs/what-is-shipping",
		},
		{
			id: "PROG-MACONDO-2",
			title: "A .gitignore file",
			level: "recommended",
			appliesTo: "software",
			predicate: { kind: "filesPresent", globs: [".gitignore"] },
			fix: "Add a .gitignore file that leaves out node_modules, .env files and build folders, so that only your own files are in the repository.",
			says: "A `.gitignore` that excludes `node_modules`, `.env`, build folders, etc.",
		},
		{
			id: "PROG-MACONDO-3",
			title: "The bill of materials is a bom.csv file",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: ["bom.csv"] },
			fix: "Save the bill of materials as a file named bom.csv, with one row for every part: its name, the quantity, the price and a link to where to buy it.",
			says: "A BOM (Bill of Materials) as a `bom.csv` file listing every part in the build, with quantity, price, and a link to where each part can be bought.",
		},
		{
			id: "PROG-MACONDO-4",
			title: "A gerbers.zip beside the PCB source files",
			level: "recommended",
			appliesTo: ["hardware"],
			condition: {
				predicate: { kind: "filesPresent", globs: pcbSources },
				describes: "a KiCad PCB project",
			},
			predicate: { kind: "filesPresent", globs: ["gerbers.zip"] },
			fix: "Export the Gerber files of your board from KiCad, zip them as gerbers.zip and commit it beside the .kicad_pro, .kicad_sch and .kicad_pcb files.",
			says: "Source files of your PCB (.kicad_pro, .kicad_sch, .kicad_pcb, or EasyEDA equivalent, plus gerbers.zip)",
		},
	],
};
