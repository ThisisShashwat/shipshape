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

type Candidate = NonNullable<ProgramRule["candidate"]>;

/**
 * What else may be the thing when the names above find nothing. The three programs' pages ask for a
 * CSV bill of materials, a STEP file and Gerber files and say no file name, so a file under another
 * name is a question for a person, not a failure: any other .csv may be the bill of materials, a
 * compressed or zipped STEP file or a zip named for the CAD model may be the model, and any zip (or
 * a Gerber layer that is not copper) may hold the Gerbers. Real Hackpad projects name their
 * fabrication zip `gerbers.zip`, `GERBER_board.zip`, `production/board.zip` and `Archive.zip`.
 */
export const csvBomElsewhere: Candidate = {
	predicate: { kind: "filesPresent", globs: ["*.csv"] },
	asks: "Is the bill of materials in a CSV file under another name? If it is, the rule is met; naming it BOM.csv lets shipshape see it.",
};

export const stepElsewhere: Candidate = {
	predicate: {
		kind: "filesPresent",
		globs: [
			"*.stpz",
			"*.p21",
			"*step*.zip",
			"*stp*.zip",
			// "cad" as a word: `*cad*` alone would take `kicad_archive.zip` for a CAD model.
			"cad*.zip",
			"*-cad*.zip",
			"*_cad*.zip",
			"* cad*.zip",
			"*3d*.zip",
			"*model*.zip",
			"*assembly*.zip",
		],
	},
	asks: "Is the .STEP file in one of those? If it is, the rule is met; a .STEP file committed on its own, not zipped, lets shipshape see it.",
};

export const gerberElsewhere: Candidate = {
	predicate: {
		kind: "filesPresent",
		globs: [
			"*.zip",
			"*.7z",
			"*.rar",
			"*.gts",
			"*.gbs",
			"*.gto",
			"*.gbo",
			"*.gtp",
			"*.gbp",
			"*.gko",
			"*.gm1",
			"*.gml",
			"*.drl",
			"*.xln",
		],
	},
	asks: "Are the Gerber files in one of those? If they are, the rule is met; zipping them as gerbers.zip lets shipshape see them.",
};

/**
 * The headings under which a README keeps its parts list when it is not called BOM, in the six
 * languages the hardware checks read: a short list, every word of it one of theirs (a test says so;
 * importing their whole list would make the file of the packs load a 3.4 kB file with it). The
 * words are matched inside a heading, so a short word that is also the start of others (`parti`,
 * `teile`, `pieces`) is left out. Of 248
 * hardware READMEs read, 27 had a heading with bom or bill of materials and 24 more one of these.
 */
export const partsHeadings: readonly string[] = [
	"parts",
	"parts list",
	"components",
	"component list",
	"lista de materiales",
	"lista de piezas",
	"lista de componentes",
	"componentes",
	"piezas",
	"materiales",
	"lista de materiais",
	"peças",
	"pecas",
	"materiais",
	"nomenclature",
	"composants",
	"pièces",
	"stückliste",
	"stueckliste",
	"bauteile",
	"komponenten",
	"distinta base",
	"componenti",
];

export const partsSection: Candidate = {
	predicate: { kind: "readmeSection", words: partsHeadings },
	asks: "Is the list of parts, as a table, under that heading? If it is, the rule is met; a heading called BOM lets shipshape see it.",
};

/**
 * A rule about a board's Gerber files is asked of a project that has a PCB project, whichever program
 * drew it: the files each editor writes, as `pcbProjectRoles` in `catalogue/roles.ts` names them (a
 * test keeps the two in step). `.pro`, which is KiCad's old project file and also a Qt one, is left out.
 */
export const pcbProject: NonNullable<ProgramRule["condition"]> = {
	predicate: {
		kind: "filesPresent",
		globs: [
			"*.kicad_pro",
			"*.kicad_sch",
			"*.kicad_pcb",
			"*.epro",
			"*.eprj",
			"*.epro2",
			"*.eprj2",
			"*.eprj3",
			"*.epcb2",
			"*.esch2",
			"sch_*_????-??-??*.json",
			"pcb_*_????-??-??*.json",
			"*.sch",
			"*.brd",
			"*.schdoc",
			"*.pcbdoc",
		],
	},
	describes: "a PCB project (KiCad, EasyEDA, Eagle or Altium)",
};

/** A rule for a KiCad project only: Macondo's, an ended program's, which asks for a file named `gerbers.zip`. */
export const kicadProject: NonNullable<ProgramRule["condition"]> = {
	predicate: {
		kind: "filesPresent",
		globs: ["*.kicad_pro", "*.kicad_sch", "*.kicad_pcb"],
	},
	describes: "a KiCad PCB project",
};
