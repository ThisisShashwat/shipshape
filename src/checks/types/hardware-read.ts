import { fromBase64 } from "../../analyse/base64.ts";
import { type Bom, bomInReadme, parseBomFile } from "../../analyse/bom.ts";
import {
	electronicsTerms,
	modelFiles,
	programmableTerms,
} from "../../analyse/hardware.ts";
import {
	bomFilesOf,
	firmwareCandidates,
} from "../../analyse/hardware-files.ts";
import { mentionsPcb, type PcbReading, readPcb } from "../../analyse/pcb.ts";
import { type TreeRoles, treeRoles } from "../../analyse/tree.ts";
import { xlsxToCsv } from "../../analyse/xlsx.ts";
import {
	type BomLanguage,
	bomLanguageNames,
	bomNameColumnExamples,
} from "../../catalogue/bom-words.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Why } from "../../model/fact.ts";
import type { Facts } from "../../model/facts.ts";
import type { FileTexts, TreeFacts } from "../../model/github.ts";
import type { Outcome } from "../../model/outcome.ts";
import { type Readme, readmeOf } from "../readme-text.ts";
import { gathered, unreadable } from "../unreadable.ts";

/** A bill of materials the project has: a file, or a table or list under a README heading. */
export type BomSource = {
	where: "file" | "readme";
	/** The file's path, or the README's heading. */
	name: string;
	/** What was read from it. Absent when the text is not there or holds nothing like a bill of materials. */
	bom?: Bom;
	/** Why a file's text is not there. */
	problem?: Why;
};

/** What the hardware rules share: the files, the README, the bills of materials and the PCB. */
export type HardwareRead = {
	tree: TreeFacts;
	roles: TreeRoles;
	readme: Readme;
	boms: BomSource[];
	/** The README's words and the entries of every bill of materials read: what a search for a word looks in. */
	text: string;
	pcb: PcbReading;
	/** The texts of the files the `hardware` fact holds. Empty when the fact was not asked for or could not be read. */
	texts: FileTexts;
	/** Why the `hardware` fact as a whole is missing. */
	missing?: Why;
	/** Where a file of the repository can be opened, ahead of its path. */
	blob?: string;
};

/** The address of a file of the repository, when it is known where the repository is. */
export const fileUrl = (
	read: HardwareRead,
	path: string,
): string | undefined =>
	read.blob === undefined ? undefined : `${read.blob}${encodeURI(path)}`;

/** The entries of the bills of materials read, one to a line: what a search for a part looks in. */
export const bomText = (boms: readonly BomSource[]): string =>
	boms
		.flatMap((source) => source.bom?.entries.map((entry) => entry.label) ?? [])
		.join("\n");

/**
 * The text of a bill of materials file: a text file as it is, a spreadsheet (kept as base64 text,
 * see `gather-hardware.ts`) as the CSV text of the sheet that lists the parts, or why it cannot be
 * unpacked.
 */
function readableText(file: {
	text: string;
	encoding?: "base64";
}): { text: string } | { problem: Why } {
	if (file.encoding !== "base64") return { text: file.text };
	const bytes = fromBase64(file.text);
	const sheet = bytes === undefined ? undefined : xlsxToCsv(bytes);
	if (sheet !== undefined && "text" in sheet) return { text: sheet.text };
	const problem = sheet?.problem ?? "its bytes were not kept intact";
	return {
		problem: {
			reason: "unreadable-format",
			detail: `a spreadsheet (.xlsx): ${problem}`,
		},
	};
}

function fileBoms(
	roles: TreeRoles,
	texts: FileTexts,
	missing: Why | undefined,
): BomSource[] {
	return bomFilesOf(roles).map((path): BomSource => {
		const file = texts[path];
		if (file?.ok) {
			const content = readableText(file);
			if ("problem" in content) {
				return { where: "file", name: path, problem: content.problem };
			}
			const bom = parseBomFile(path, content.text);
			return { where: "file", name: path, ...(bom ? { bom } : {}) };
		}
		const problem = file ? file.why : missing;
		return { where: "file", name: path, ...(problem ? { problem } : {}) };
	});
}

function readmeBoms(readme: Readme): BomSource[] {
	if (readme.text === "") return [];
	const section = bomInReadme(readme.text);
	return section
		? [
				{
					where: "readme",
					name: section.heading,
					...(section.bom ? { bom: section.bom } : {}),
				},
			]
		: [];
}

type Reading = { read: HardwareRead } | { stop: Outcome };

/**
 * Thirteen rules read the same files and README, and `HW-COMPLETE` runs eight of them again, so
 * the reading (the README is parsed for its bill of materials) is kept for as long as the facts
 * live: a report is rebuilt after every answer, on the same facts, and must not parse them each time.
 */
const readings = new WeakMap<Facts, Reading>();

/**
 * What the hardware rules read, or the outcome that ends the rule early: a repository or file list
 * that could not be read is that fact's problem, said once. A missing README is not: the rules
 * still look at the files.
 */
export function readHardware(facts: Facts): Reading {
	let reading = readings.get(facts);
	if (reading === undefined) {
		reading = readFiles(facts);
		readings.set(facts, reading);
	}
	return reading;
}

function readFiles(facts: Facts): Reading {
	if (facts.repo !== undefined && !facts.repo.ok) {
		return { stop: unreadable("The repository", facts.repo) };
	}
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return { stop: unreadable("The list of files", tree) };
	const roles = treeRoles(tree.value);
	const readme = readmeOf(facts);
	const hardware = facts.hardware;
	const texts = hardware?.ok ? hardware.value : {};
	const missing = hardware && !hardware.ok ? hardware.why : undefined;
	const boms = [...fileBoms(roles, texts, missing), ...readmeBoms(readme)];
	const text = [readme.text, bomText(boms)].join("\n");
	return {
		read: {
			tree: tree.value,
			roles,
			readme,
			boms,
			text,
			pcb: readPcb(roles, mentionsPcb(text)),
			texts,
			...(missing ? { missing } : {}),
			...(facts.repo?.ok
				? {
						blob: `${facts.repo.value.htmlUrl}/blob/${facts.repo.value.defaultBranch}/`,
					}
				: {}),
		},
	};
}

/** How a bill of materials is named in a report: the file, or the README's section. */
export const bomName = (source: BomSource): string =>
	source.where === "file"
		? source.name
		: `the README's "${source.name}" section`;

/** The bills of materials that exist: any file named like one, and a README section that holds a table or list. */
export const existingBoms = (read: HardwareRead): BomSource[] =>
	read.boms.filter((source) => source.where === "file" || source.bom);

/** A bill of materials that was read. */
export type ReadBom = BomSource & { bom: Bom };

/** The reason a table cannot be read: its header has no column named like a part, with the words of each language that would do. */
const noNameColumn = `no column is named like a part (${Object.entries(
	bomNameColumnExamples,
)
	.map(
		([language, words]) =>
			`${bomLanguageNames[language as BomLanguage]}: ${words.join(", ")}`,
	)
	.join("; ")})`;

/**
 * The bill of materials a rule judges, or the outcome that ends the rule: with none, `HW-BOM` fails
 * once and these rules step aside; one that cannot be read is `unavailable` with the reason. A file
 * is preferred to the README's table: it is the fuller list.
 */
export function usableBom(
	read: HardwareRead,
): { source: ReadBom } | { stop: Outcome } {
	const existing = existingBoms(read);
	const first = existing[0];
	if (first === undefined) {
		return {
			stop: {
				kind: "notApplicable",
				summary:
					"The project has no bill of materials (see HW-BOM), so there is nothing to read here.",
			},
		};
	}
	// The first file that is a list of parts: one named like a bill of materials may be a log or notes.
	const usable = existing.find(
		(candidate): candidate is ReadBom => candidate.bom?.nameColumn === true,
	);
	if (usable) return { source: usable };
	const parsed = existing.find((candidate) => candidate.bom !== undefined);
	const why: Why = parsed
		? { reason: "unreadable-format", detail: noNameColumn }
		: (existing.find((candidate) => candidate.problem)?.problem ?? {
				reason: "unreadable-format",
				detail: "nothing in it looks like a list of parts",
			});
	const shown = parsed ?? first;
	return {
		stop: {
			kind: "unavailable",
			why,
			summary: `${bomName(shown)} could not be read: ${whyText(why)}.`,
			evidence: [{ label: "Bill of materials", value: bomName(shown) }],
		},
	};
}

/** The reasons to think the project has electronics: a PCB, firmware files, and the words a README or BOM uses for them. */
export function electronicsReasons(read: HardwareRead): string[] {
	const { roles, pcb, text } = read;
	return [
		...(pcb.inUse ? ["a PCB"] : []),
		...((roles.roles.firmware ?? []).length > 0 ? ["firmware files"] : []),
		...programmableTerms(text, pcb.inUse),
		...electronicsTerms(text),
	];
}

/** Only models: model files, and no electronics and no bill of materials. */
export const isModelsOnly = (read: HardwareRead): boolean =>
	modelFiles(read.roles).length > 0 &&
	electronicsReasons(read).length === 0 &&
	existingBoms(read).length === 0;

/** The source files to look at for firmware: the ones that were to be read, chosen the way the gatherer chose them. */
export const firmwareFilesToRead = (read: HardwareRead): string[] =>
	firmwareCandidates(read.tree, read.roles);
