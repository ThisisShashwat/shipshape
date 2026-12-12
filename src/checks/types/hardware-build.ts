import { programmableTerms, readFirmware } from "../../analyse/hardware.ts";
import { foldedTermsIn } from "../../analyse/words.ts";
import { printSettingWords } from "../../catalogue/hardware-words.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Evidence, Outcome } from "../../model/outcome.ts";
import type { Check, CheckContext } from "../context.ts";
import { englishNote } from "../readme-language.ts";
import { readReadme } from "../readme-read.ts";
import { list } from "../readme-text.ts";
import { counted, excerpt } from "../text.ts";
import { hardwareBomChecks } from "./hardware-bom.ts";
import { hardwarePartsChecks } from "./hardware-parts.ts";
import { hardwarePcbChecks } from "./hardware-pcb.ts";
import {
	fileUrl,
	firmwareFilesToRead,
	type HardwareRead,
	readHardware,
} from "./hardware-read.ts";

function pathEvidence(
	read: HardwareRead,
	label: string,
	paths: readonly string[],
): Evidence[] {
	return paths.slice(0, 5).map((path): Evidence => {
		const url = fileUrl(read, path);
		return { label, value: path, ...(url ? { url } : {}) };
	});
}

const firmware: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	const reading = readFirmware(
		read.roles,
		firmwareFilesToRead(read),
		read.texts,
		read.missing,
		read.text,
	);
	const parts = programmableTerms(read.text, read.pcb.inUse);
	if (parts.length === 0 && reading.source.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"Nothing shows a programmable part (no microcontroller board, chip or keyboard controller is named), so no firmware is needed.",
		};
	}
	const evidence: Evidence[] = [
		{
			label: "Programmable parts named",
			value:
				parts.length === 0
					? "none (but firmware files are there)"
					: list([...new Set(parts)]),
		},
		...(reading.source.length > 0
			? pathEvidence(read, "Firmware source", reading.source)
			: [{ label: "Firmware source", value: "none found" }]),
	];
	if (reading.source.length > 0) {
		return {
			kind: "met",
			summary: `The firmware source is in the repository: ${list(reading.source, 3)}.`,
			evidence,
		};
	}
	if (reading.unread) {
		return {
			kind: "unavailable",
			why: reading.unread,
			summary: `The source files that could show whether the firmware is there could not be read: ${whyText(reading.unread)}.`,
			evidence,
		};
	}
	if (reading.compiled.length > 0) {
		return {
			kind: "borderline",
			summary: `Only compiled firmware is in the repository (${list(reading.compiled, 3)}): the source is needed too, so that someone can change it.`,
			evidence: [
				...evidence,
				...pathEvidence(read, "Compiled firmware", reading.compiled),
			],
		};
	}
	return {
		kind: "notMet",
		summary: `The project has a programmable part (${list([...new Set(parts)], 3)}) but no firmware source in the repository. A basic, untested version is fine while the project is a design.`,
		evidence,
	};
};

const readmeBuild: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const build = summary.sections.filter((section) =>
		section.kinds.includes("build"),
	);
	const printing = foldedTermsIn(text, printSettingWords);
	const evidence: Evidence[] = [
		{
			label: "What the project is",
			value: summary.firstParagraph
				? excerpt(summary.firstParagraph)
				: "no paragraph of prose near the top",
		},
		{
			label: "The build section",
			value:
				build.length > 0
					? build
							.map(
								(section) =>
									`"${section.heading}" (${counted(section.words, "word")})`,
							)
							.join("\n")
					: "no section headed build, assembly, steps or flashing",
		},
		{
			label: "Print settings",
			value: printing.length > 0 ? list(printing) : "none mentioned",
		},
		{
			label: "Flashing steps found",
			value:
				summary.mentions.flashing.length > 0
					? list(summary.mentions.flashing)
					: "none",
		},
	];
	return {
		kind: "needsPerson",
		summary:
			build.length > 0
				? `The README has a build section (${build.map((section) => `"${section.heading}"`).join(", ")}): check that every special step (wiring order, print settings, fasteners, flashing) is written down.`
				: `The README has no section headed build, assembly, steps or flashing: check whether anything special is needed to build the project (wiring order, print settings, fasteners, flashing) and, if so, that it is written down.${englishNote(facts)}`,
		evidence,
	};
};

const photo: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const pictures = read.readme.summary.images.filter((image) => !image.badge);
	if (pictures.length === 0) {
		return {
			kind: "notMet",
			summary:
				"The README shows no picture of the hardware or model: a photo of the build, a render, a PCB view or the wiring diagram would show people what you made.",
			evidence: [
				{
					label: "Pictures in the README",
					value: `${read.readme.summary.images.length === 0 ? "none" : "only badges"}`,
				},
			],
		};
	}
	return {
		kind: "met",
		summary: `The README shows the project in ${counted(pictures.length, "picture")}.`,
		evidence: [
			{
				label: "Pictures in the README",
				value: pictures
					.slice(0, 5)
					.map((image) => image.src)
					.join("\n"),
			},
		],
	};
};

/** The rules about whether a repository holds everything: the required ones the guidelines tie to being reproducible. */
const completeness: Record<string, Check> = {
	"HW-BOM": hardwareBomChecks["HW-BOM"] as Check,
	"HW-BOM-ALL": hardwareBomChecks["HW-BOM-ALL"] as Check,
	"HW-BOM-SPECIFIC": hardwareBomChecks["HW-BOM-SPECIFIC"] as Check,
	"HW-PCB-FILES": hardwarePcbChecks["HW-PCB-FILES"] as Check,
	"HW-WIRING": hardwarePcbChecks["HW-WIRING"] as Check,
	"HW-CAD-MODIFIABLE": hardwarePartsChecks["HW-CAD-MODIFIABLE"] as Check,
	"HW-FIRMWARE": firmware,
	"HW-README-BUILD": readmeBuild,
};

const outcomeWords: Record<Outcome["kind"], string> = {
	met: "met",
	notMet: "not met",
	borderline: "met with a warning",
	needsPerson: "a person has to answer",
	unavailable: "could not be read",
	notApplicable: "not applicable",
};

const complete: Check = (context: CheckContext) => {
	const outcomes = Object.entries(completeness).map(
		([id, check]) => [id, check(context)] as const,
	);
	const evidence = outcomes.map(
		([id, outcome]): Evidence => ({
			label: id,
			value: outcomeWords[outcome.kind],
		}),
	);
	const unmet = outcomes
		.filter(([, outcome]) => outcome.kind === "notMet")
		.map(([id]) => id);
	if (unmet.length > 0) {
		return {
			kind: "notMet",
			summary: `The repository is not complete: these hardware rules are not met (${unmet.join(", ")}).`,
			evidence,
		};
	}
	const open = outcomes.filter(([, outcome]) =>
		["needsPerson", "unavailable"].includes(outcome.kind),
	).length;
	return {
		kind: "needsPerson",
		summary:
			open === 0
				? "No hardware rule found anything missing. Check that someone with basic building skills could make the project from this repository alone."
				: `No hardware rule found anything missing, and ${counted(open, "rule")} still need${open === 1 ? "s" : ""} a person's answer or could not be read. Check that someone with basic building skills could make the project from this repository alone.`,
		evidence,
	};
};

export const hardwareBuildChecks: Record<string, Check> = {
	"HW-FIRMWARE": firmware,
	"HW-README-BUILD": readmeBuild,
	"HW-PHOTO": photo,
	"HW-COMPLETE": complete,
};
