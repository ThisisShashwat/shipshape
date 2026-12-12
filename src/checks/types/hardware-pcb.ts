import { offBoardTerms, wiringImages } from "../../analyse/hardware.ts";
import type { Evidence } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { list } from "../readme-text.ts";
import {
	bomText,
	electronicsReasons,
	fileUrl,
	type HardwareRead,
	readHardware,
} from "./hardware-read.ts";

const pcbFiles: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { pcb } = result.read;
	if (!pcb.inUse) {
		return {
			kind: "notApplicable",
			summary:
				"The project has no PCB: no board file, no Gerber files, and the README and bill of materials name none.",
		};
	}
	const evidence: Evidence[] = [
		{ label: "What says a PCB is in use", value: pcb.reasons.join("; ") },
		{
			label: pcb.tool
				? `${pcb.tool} project files found`
				: "Project files found",
			value: pcb.found.length > 0 ? pcb.found.join("\n") : "none",
		},
	];
	if (pcb.complete) {
		return {
			kind: "met",
			summary: `The ${pcb.tool} project is in the repository: ${pcb.found.join(", ")}.`,
			evidence,
		};
	}
	if (pcb.outputOnly) {
		return {
			kind: "notMet",
			summary:
				"The repository has Gerber or drill files, which are what a fabricator needs, but not the editable PCB project (for KiCad: .kicad_pro, .kicad_sch and .kicad_pcb).",
			evidence,
		};
	}
	if (pcb.tool === undefined) {
		return {
			kind: "notMet",
			summary:
				"The README or bill of materials mentions a PCB, but the repository has no PCB project files (for KiCad: .kicad_pro, .kicad_sch and .kicad_pcb).",
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `The ${pcb.tool} project is missing ${pcb.missing.join(" and ")}.`,
		evidence: [
			...evidence,
			{ label: "Missing", value: pcb.missing.join("\n") },
		],
	};
};

/** The diagrams of a repository: files named like a wiring diagram and the README's pictures that say they are one. */
function diagramsOf(read: HardwareRead): Evidence[] {
	const files = (read.roles.roles.wiring ?? []).map(
		(path): Evidence => ({
			label: "Diagram file",
			value: path,
			...(fileUrl(read, path) ? { url: fileUrl(read, path) } : {}),
		}),
	);
	const pictures = wiringImages(read.readme.summary?.images ?? []).map(
		(image): Evidence => ({ label: "Picture in the README", value: image.src }),
	);
	return [...files, ...pictures];
}

const wiring: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	const electronics = electronicsReasons(read);
	if (electronics.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"Nothing shows electronics (no PCB, firmware, microcontroller, sensor or LED), so no wiring diagram is needed.",
		};
	}
	const diagrams = diagramsOf(read);
	const found: Evidence = {
		label: "Diagram files or images found",
		value:
			diagrams.length === 0 ? "none" : list(diagrams.map((item) => item.value)),
	};
	if (read.pcb.complete) {
		const offBoard = offBoardTerms(bomText(read.boms));
		if (offBoard.length === 0) {
			return {
				kind: "notApplicable",
				summary: `The ${read.pcb.tool} project is complete and the bill of materials names no part wired to it from off the board, so the schematic is the wiring.`,
			};
		}
		const offBoardEvidence: Evidence = {
			label: "Parts the BOM names that are wired to a board",
			value: offBoard.join(", "),
		};
		// A module that plugs into the board is on the PCB, a battery on a cable is not: only a person
		// can tell, so with a PCB project the answer is asked for, never failed.
		return {
			kind: "needsPerson",
			summary:
				diagrams.length > 0
					? `The PCB project is complete, and the bill of materials names parts that may be wired to it from off the board (${offBoard.join(", ")}). A diagram is in the repository: check it shows how they connect.`
					: `The PCB project is complete, and the bill of materials names parts that may be wired to it from off the board (${offBoard.join(", ")}). There is no wiring diagram: check whether they plug into the board, and if they are wired on, add one.`,
			evidence: [found, offBoardEvidence, ...diagrams],
		};
	}
	const why: Evidence = {
		label: "Electronics found",
		value: list([...new Set(electronics)]),
	};
	return diagrams.length > 0
		? {
				kind: "needsPerson",
				summary: `The project has electronics and no complete PCB project; a wiring diagram is in the repository: check it shows how everything connects.`,
				evidence: [found, why, ...diagrams],
			}
		: {
				kind: "notMet",
				summary:
					"The project has electronics and no complete PCB project (a schematic and a board), and there is no wiring diagram, so nothing shows how it is connected.",
				evidence: [found, why],
			};
};

export const hardwarePcbChecks: Record<string, Check> = {
	"HW-PCB-FILES": pcbFiles,
	"HW-WIRING": wiring,
};
