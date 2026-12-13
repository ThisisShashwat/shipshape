import type { ProgramRule } from "../../model/program.ts";

/** What the hardware programs ask of a repository, in the names they use: a CSV bill of materials, a STEP file of the CAD model. */
export const csvBom: readonly string[] = ["*bom*.csv"];
export const stepFiles: readonly string[] = ["*.step", "*.stp"];
/**
 * The Gerber files of a board: left as KiCad writes them (the extensions of its two copper layers), or
 * zipped, and the name of the zip varies (`gerbers.zip`, `GERBER_board-v1.1.zip`, `production/board.zip`
 * were the three of the first four real Hackpad projects read), so a zip counts when its name says
 * Gerber or it sits in the folder that makers keep their fabrication files in.
 */
export const gerberFiles: readonly string[] = [
	"*gerber*.zip",
	"*.gbr",
	"*.gtl",
	"*.gbl",
	"**/production/*.zip",
	"**/fabrication/*.zip",
	"**/manufactur*/*.zip",
	"**/jlcpcb/*.zip",
	"**/gerber*/*.zip",
];

/** A rule about a board's Gerber files is asked of a project that has a KiCad PCB project, not of every hardware project. */
export const kicadProject: NonNullable<ProgramRule["condition"]> = {
	predicate: {
		kind: "filesPresent",
		globs: ["*.kicad_pro", "*.kicad_sch", "*.kicad_pcb"],
	},
	describes: "a KiCad PCB project",
};
