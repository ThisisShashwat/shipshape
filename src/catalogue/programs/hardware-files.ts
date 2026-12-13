import type { ProgramRule } from "../../model/program.ts";

/** What the hardware programs ask of a repository, in the names they use: a CSV bill of materials, a STEP file of the CAD model. */
export const csvBom: readonly string[] = ["*bom*.csv"];
export const stepFiles: readonly string[] = ["*.step", "*.stp"];
/** The Gerber files of a board, zipped (`gerbers.zip`, `GERBER_board-v1.1.zip`: the name varies) or left as KiCad writes them (the extensions of its two copper layers). */
export const gerberFiles: readonly string[] = [
	"*gerber*.zip",
	"*.gbr",
	"*.gtl",
	"*.gbl",
];

/** A rule about a board's Gerber files is asked of a project that has a KiCad PCB project, not of every hardware project. */
export const kicadProject: NonNullable<ProgramRule["condition"]> = {
	predicate: {
		kind: "filesPresent",
		globs: ["*.kicad_pro", "*.kicad_sch", "*.kicad_pcb"],
	},
	describes: "a KiCad PCB project",
};
