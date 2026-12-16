import type { FileRole } from "./roles.ts";

/**
 * One file a project made in a PCB tool needs: found when a file has one of `roles`, or one of
 * `weak` roles. A weak role is an extension other tools use too (a Qt `.pro`, Eagle's `.sch`): it
 * fills the part only in a project that has a file of a strong role, so it never starts a project.
 */
export type PcbPart = {
	label: string;
	roles: readonly FileRole[];
	weak?: readonly FileRole[];
};

export type PcbTool = {
	name: string;
	/** Every part must be in the repository for the editable project to be there. */
	parts: readonly PcbPart[];
};

/**
 * The editable PCB projects the guidelines name (KiCad's three files, Eagle's two, Altium's two, an
 * EasyEDA export, or the three files of an EasyEDA Pro 3 folder). KiCad 5's `.pro` and `.sch` count for KiCad: they are told from Eagle's `.sch`
 * and a Qt `.pro` by the `.kicad_pcb` that comes with them, since the tool with the most files found wins.
 */
export const pcbTools: readonly PcbTool[] = [
	{
		name: "KiCad",
		parts: [
			{
				label: "a project file (.kicad_pro)",
				roles: ["pcb-kicad-project"],
				weak: ["pcb-kicad-legacy-project"],
			},
			{
				label: "a schematic (.kicad_sch)",
				roles: ["pcb-kicad-schematic"],
				weak: ["pcb-eagle-schematic"],
			},
			{ label: "a board (.kicad_pcb)", roles: ["pcb-kicad-board"] },
		],
	},
	{
		name: "Eagle",
		parts: [
			{ label: "a schematic (.sch)", roles: ["pcb-eagle-schematic"] },
			{ label: "a board (.brd)", roles: ["pcb-eagle-board"] },
		],
	},
	{
		name: "Altium",
		parts: [
			{ label: "a schematic (.SchDoc)", roles: ["pcb-altium-schematic"] },
			{ label: "a board (.PcbDoc)", roles: ["pcb-altium-board"] },
		],
	},
	{
		name: "EasyEDA",
		parts: [{ label: "the project export", roles: ["pcb-easyeda"] }],
	},
	// Listed after the export: a repository that has both is complete by its export, which wins a tie.
	{
		name: "EasyEDA",
		parts: [
			{ label: "a project file (.eprj3)", roles: ["pcb-easyeda-project"] },
			{ label: "a schematic (.esch2)", roles: ["pcb-easyeda-schematic"] },
			{ label: "a board (.epcb2)", roles: ["pcb-easyeda-board"] },
		],
	},
	{
		name: "EasyEDA",
		parts: [
			{
				label: "a schematic export (SCH_<name>_<date>.json)",
				roles: ["pcb-easyeda-schematic-export"],
			},
			{
				label: "a board export (PCB_<name>_<date>.json)",
				roles: ["pcb-easyeda-board-export"],
			},
		],
	},
];

/** The roles of a file that is a board: its presence means a PCB is in use. */
export const boardRoles: readonly FileRole[] = [
	"pcb-kicad-board",
	"pcb-eagle-board",
	"pcb-altium-board",
	"pcb-easyeda",
	"pcb-easyeda-board",
	"pcb-easyeda-board-export",
];
