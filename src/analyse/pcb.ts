import { noPcbWords, pcbWords } from "../catalogue/hardware-words.ts";
import { boardRoles, type PcbTool, pcbTools } from "../catalogue/pcb-tools.ts";
import type { FileRole } from "../catalogue/roles.ts";
import type { TreeRoles } from "./tree.ts";
import { normalise } from "./words.ts";

/** What a repository holds of a PCB: whether one is in use, which tool it is in, and what is missing. */
export type PcbReading = {
	inUse: boolean;
	/** What says a PCB is in use: a board file, Gerber files, the README or the BOM. */
	reasons: string[];
	/** The tool of the editable project, when files of one were found. */
	tool?: string;
	/** The editable project files found, one for each part of the tool's project. */
	found: string[];
	/** The parts of the tool's project that are not in the repository. */
	missing: string[];
	/** The repository holds Gerber or drill files and no editable project at all. */
	outputOnly: boolean;
	/** A schematic and a board (or a whole EasyEDA export) are there: the project can be opened and edited. */
	complete: boolean;
};

/** Whether some text names a PCB the project has: "a custom PCB", not "no PCB" or "without a PCB". */
export function mentionsPcb(text: string): boolean {
	const words = normalise(text).split(" ");
	return words.some((word, index) => {
		if (!pcbWords.includes(word) && !isPcbPhrase(words, index)) return false;
		const before = words.slice(Math.max(0, index - 2), index);
		return !before.some((earlier) => noPcbWords.includes(earlier));
	});
}

/** "printed circuit board" starts at `index`. */
function isPcbPhrase(words: readonly string[], index: number): boolean {
	return words.slice(index, index + 3).join(" ") === "printed circuit board";
}

const shallowest = (paths: readonly string[]): string | undefined =>
	[...paths].sort(
		(a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b),
	)[0];

type Match = {
	tool: PcbTool;
	found: string[];
	missing: string[];
	/** A file has a strong role: the project is this tool's, not another tool's lookalike. */
	anchored: boolean;
};

const filesOf = (
	roles: TreeRoles,
	wanted: readonly FileRole[] = [],
): string[] => wanted.flatMap((role) => roles.roles[role] ?? []);

function matchTool(tool: PcbTool, roles: TreeRoles): Match {
	const found: string[] = [];
	const missing: string[] = [];
	let anchored = false;
	for (const part of tool.parts) {
		const strong = shallowest(filesOf(roles, part.roles));
		const path = strong ?? shallowest(filesOf(roles, part.weak));
		anchored ||= strong !== undefined;
		if (path === undefined) missing.push(part.label);
		else found.push(path);
	}
	return { tool, found, missing, anchored };
}

/** The tool with the most project files in the repository; the first listed wins a tie. */
function bestMatch(roles: TreeRoles): Match | undefined {
	return pcbTools
		.map((tool) => matchTool(tool, roles))
		.filter((match) => match.anchored)
		.reduce<Match | undefined>(
			(top, match) =>
				top === undefined || match.found.length > top.found.length
					? match
					: top,
			undefined,
		);
}

function reasonsFor(
	roles: TreeRoles,
	mentioned: boolean,
): { reasons: string[]; output: boolean } {
	const reasons: string[] = [];
	for (const role of boardRoles) {
		const path = shallowest(roles.roles[role] ?? []);
		if (path !== undefined) reasons.push(`a board file (${path})`);
	}
	const output = (roles.roles["pcb-output"] ?? []).length > 0;
	if (output) reasons.push("Gerber or drill files");
	if (mentioned) reasons.push("the README or the BOM mentions a PCB");
	return { reasons, output };
}

/**
 * What a repository holds of a PCB. A PCB is in use when a board file or Gerber files exist or the
 * README or BOM names one (`mentioned`). The editable project is complete when the best-matching
 * tool has every one of its files; Gerber files alone are a fabrication output, not a project.
 */
export function readPcb(roles: TreeRoles, mentioned: boolean): PcbReading {
	const { reasons, output } = reasonsFor(roles, mentioned);
	const match = bestMatch(roles);
	return {
		inUse: reasons.length > 0,
		reasons,
		...(match ? { tool: match.tool.name } : {}),
		found: match?.found ?? [],
		missing: match?.missing ?? [],
		outputOnly: match === undefined && output,
		complete: match !== undefined && match.missing.length === 0,
	};
}
