import { type BomDetail, isGenericPart } from "../../analyse/bom.ts";
import {
	partsInFirmware,
	partsNotInBom,
	readFirmware,
	schematicValues,
	valuesNotInBom,
} from "../../analyse/hardware.ts";
import {
	firmwareSources,
	schematicFilesOf,
} from "../../analyse/hardware-files.ts";
import type { Evidence } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { list } from "../readme-text.ts";
import { counted } from "../text.ts";
import {
	type BomSource,
	bomName,
	existingBoms,
	fileUrl,
	firmwareFilesToRead,
	type HardwareRead,
	isModelsOnly,
	readHardware,
	usableBom,
} from "./hardware-read.ts";

const entryCount = (count: number): string =>
	`${count} ${count === 1 ? "entry" : "entries"}`;

/** What a bill of materials is, for evidence: where it is and, when it was read, how many lines it has. */
function describe(read: HardwareRead, source: BomSource): Evidence {
	const url = source.where === "file" ? fileUrl(read, source.name) : undefined;
	return {
		label: "Bill of materials",
		value: source.bom
			? `${bomName(source)}, ${counted(source.bom.entries.length, "line")}`
			: bomName(source),
		...(url ? { url } : {}),
	};
}

const bomPresent: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	const found = existingBoms(read);
	if (found.length > 0) {
		return {
			kind: "met",
			summary: `The project has a bill of materials: ${found.map(bomName).join(" and ")}.`,
			evidence: found.map((source) => describe(read, source)),
		};
	}
	if (isModelsOnly(read)) {
		return {
			kind: "notApplicable",
			summary:
				"The project is 3D models and no electronics, so a bill of materials is not required.",
		};
	}
	const empty = read.boms.find((source) => source.where === "readme");
	return {
		kind: "notMet",
		summary: empty
			? `The README has a "${empty.name}" section, but it holds no table or list of parts, and there is no BOM file.`
			: "There is no bill of materials: no file named bom, bill-of-materials or parts, and no README section with a table or list of parts.",
		evidence: [
			{
				label: "Files named like a BOM",
				value: "none",
			},
			{
				label: "README section",
				value: empty ? `"${empty.name}", with no table or list` : "none",
			},
		],
	};
};

const bomSpecific: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const used = usableBom(result.read);
	if ("stop" in used) return used.stop;
	const { source } = used;
	const { entries } = source.bom;
	const evidence = [describe(result.read, source)];
	if (entries.length === 0) {
		return {
			kind: "notMet",
			summary: `${bomName(source)} has no parts listed.`,
			evidence,
		};
	}
	const vague = entries.filter((entry) => entry.names.every(isGenericPart));
	if (vague.length === 0) {
		return {
			kind: "met",
			summary: `Every one of the ${entryCount(entries.length)} in ${bomName(source)} names a specific part.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `${vague.length} of ${entryCount(entries.length)} in ${bomName(source)} ${vague.length === 1 ? "is" : "are"} too vague to buy: ${list(vague.map((entry) => `"${entry.label}"`))}. Name the brand and model, like "Seeed Studio XIAO RP2040", not "microcontroller".`,
		evidence: [
			...evidence,
			{
				label: "Entries too vague to buy",
				value: vague.map((entry) => entry.label).join("\n"),
			},
		],
	};
};

const detailWords: Record<BomDetail, string> = {
	quantity: "a quantity",
	price: "a price",
	link: "a place to buy it",
};

const bomDetails: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const used = usableBom(result.read);
	if ("stop" in used) return used.stop;
	const { source } = used;
	const missing = (Object.keys(detailWords) as BomDetail[]).filter(
		(detail) => !source.bom.details[detail],
	);
	const evidence = [
		describe(result.read, source),
		{
			label: source.bom.format === "table" ? "Columns" : "Every line gives",
			value: (Object.keys(detailWords) as BomDetail[])
				.map(
					(detail) =>
						`${detailWords[detail]}: ${source.bom.details[detail] ? "yes" : "no"}`,
				)
				.join("\n"),
		},
	];
	if (missing.length === 0) {
		return {
			kind: "met",
			summary: `${bomName(source)} gives a quantity, a price and a place to buy each part.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `${bomName(source)} does not give ${missing.map((detail) => detailWords[detail]).join(", or ")} for each part.`,
		evidence,
	};
};

/** The parts the firmware files that were read name, and the files they came from. */
function firmwareParts(read: HardwareRead): {
	files: string[];
	parts: string[];
} {
	const { source } = readFirmware(
		read.roles,
		firmwareFilesToRead(read),
		read.texts,
		read.missing,
		read.text,
	);
	const files = [
		...new Set([...source, ...firmwareSources(read.tree, read.roles)]),
	].filter((path) => read.texts[path]?.ok);
	const text = files
		.map((path) => {
			const file = read.texts[path];
			return file?.ok ? file.text : "";
		})
		.join("\n");
	return { files, parts: partsInFirmware(text) };
}

const bomAll: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	const used = usableBom(read);
	if ("stop" in used) return used.stop;
	const { source } = used;
	const bomText = source.bom.entries.map((entry) => entry.label).join("\n");
	const named = partsNotInBom(read.readme.text, bomText);
	const schematic = schematicFilesOf(read.roles)
		.map((path) => read.texts[path])
		// Eagle's `.sch` is XML: it is a schematic, but not one whose values are read here.
		.find((file) => file?.ok && !file.text.trimStart().startsWith("<"));
	const inSchematic = schematic?.ok
		? schematicValues(schematic.text)
		: undefined;
	const values = inSchematic && valuesNotInBom(inSchematic, bomText);
	const firmware = firmwareParts(read);
	const inFirmware = valuesNotInBom(firmware.parts, bomText);
	const evidence: Evidence[] = [
		describe(read, source),
		{
			label: "Parts listed",
			value:
				source.bom.entries.length === 0
					? "none"
					: list(
							source.bom.entries.map((entry) => entry.label),
							12,
						),
		},
		{
			label: "Parts the README names that the BOM does not",
			value: named.length === 0 ? "none" : named.join(", "),
		},
		{
			label: "Values in the schematic that the BOM does not mention",
			value:
				values === undefined || inSchematic === undefined
					? "no KiCad schematic was read"
					: inSchematic.length === 0
						? "the schematic holds no part values that could be read"
						: values.length === 0
							? `none (${counted(inSchematic.length, "value")} checked)`
							: list(values, 12),
		},
		{
			label: "Parts the firmware names that the BOM does not mention",
			value:
				firmware.files.length === 0
					? "no firmware source was read"
					: firmware.parts.length === 0
						? "the firmware names no parts that could be recognised"
						: inFirmware.length === 0
							? `none (${counted(firmware.parts.length, "part")} checked)`
							: list(inFirmware, 12),
		},
	];
	const gaps = named.length + (values?.length ?? 0) + inFirmware.length;
	return {
		kind: "needsPerson",
		summary:
			gaps === 0
				? `${bomName(source)} lists ${counted(source.bom.entries.length, "part")}; nothing else was found that it leaves out. Check that it holds every component, including parts the maker already owns.`
				: `${bomName(source)} lists ${counted(source.bom.entries.length, "part")}, and other parts or values turned up elsewhere that it does not mention. Check that it holds every component, including parts the maker already owns.`,
		evidence,
	};
};

export const hardwareBomChecks: Record<string, Check> = {
	"HW-BOM": bomPresent,
	"HW-BOM-ALL": bomAll,
	"HW-BOM-SPECIFIC": bomSpecific,
	"HW-BOM-DETAILS": bomDetails,
};
