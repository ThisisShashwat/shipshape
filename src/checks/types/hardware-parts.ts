import {
	cadLinks,
	cadSources,
	meshFiles,
	modelFiles,
	modelSources,
	printedTerms,
} from "../../analyse/hardware.ts";
import type { Evidence } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { list } from "../readme-text.ts";
import { counted } from "../text.ts";
import {
	fileUrl,
	type HardwareRead,
	isModelsOnly,
	readHardware,
} from "./hardware-read.ts";

const extensionOf = (path: string): string =>
	path.slice(path.lastIndexOf(".")).toLowerCase();

/** `.stl (3), .step (1)`: the kinds of model file and how many of each. */
function fileTypes(paths: readonly string[]): string {
	const counts = new Map<string, number>();
	for (const path of paths) {
		const extension = extensionOf(path);
		counts.set(extension, (counts.get(extension) ?? 0) + 1);
	}
	return [...counts].map(([type, count]) => `${type} (${count})`).join(", ");
}

const linksOf = (read: HardwareRead) =>
	cadLinks(read.readme.summary?.links ?? []);

function modelEvidence(
	read: HardwareRead,
	paths: readonly string[],
): Evidence[] {
	return paths.slice(0, 5).map((path): Evidence => {
		const url = fileUrl(read, path);
		return { label: "Model file", value: path, ...(url ? { url } : {}) };
	});
}

const cadModifiable: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	const meshes = meshFiles(read.roles);
	const printed = printedTerms(read.text);
	if (meshes.length === 0 && printed.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"Nothing shows a 3D-printed part (no STL, 3MF or OBJ file, and the README does not mention printing), so no CAD file is needed.",
		};
	}
	const sources = modelSources(read.roles);
	const links = linksOf(read).suggested;
	const evidence: Evidence[] = [
		{
			label: "3D-printed parts",
			value:
				meshes.length > 0
					? `${counted(meshes.length, "mesh file")}: ${fileTypes(meshes)}`
					: `the README mentions ${list(printed)}`,
		},
		{
			label: "Editable models",
			value:
				sources.length + links.length === 0
					? "none"
					: [...sources, ...links.map((link) => link.url)].join("\n"),
		},
	];
	if (sources.length > 0 || links.length > 0) {
		return {
			kind: "met",
			summary: `The printed parts come with a model that can be edited: ${list([...sources, ...links.map((link) => link.url)], 3)}.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			meshes.length > 0
				? "The 3D models are meshes only (STL, 3MF or OBJ), which cannot be edited: add the CAD source (a STEP, Fusion, FreeCAD or OpenSCAD file, or an Onshape link)."
				: "The README mentions 3D-printed parts, but the repository has no model files at all: add the CAD source and the STL files.",
		evidence,
	};
};

const technical: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	if (!isModelsOnly(read)) {
		return {
			kind: "notApplicable",
			summary:
				"The project is more than 3D models (it has electronics or a bill of materials), so it is judged by its hardware.",
		};
	}
	const cad = cadSources(read.roles);
	const links = linksOf(read).suggested;
	if (cad.length > 0 || links.length > 0) {
		return {
			kind: "met",
			summary: `The model is made in CAD software (${list([...cad, ...links.map((link) => link.url)], 3)}), so it is technical in process.`,
			evidence: [
				{
					label: "File types found",
					value: fileTypes(modelFiles(read.roles)),
				},
				...modelEvidence(read, cad),
			],
		};
	}
	return {
		kind: "needsPerson",
		summary:
			"The project is 3D models only and has no CAD source, only Blender, STL or OBJ files: a person has to say whether it is a technical component or an artistic model.",
		evidence: [
			{ label: "File types found", value: fileTypes(modelFiles(read.roles)) },
			...modelEvidence(read, modelFiles(read.roles)),
		],
	};
};

const cadTool: Check = ({ facts }) => {
	const result = readHardware(facts);
	if ("stop" in result) return result.stop;
	const { read } = result;
	const tinkercad = linksOf(read).disallowed;
	if (tinkercad.length > 0) {
		return {
			kind: "notMet",
			summary:
				"The README links to Tinkercad, which the guidelines do not accept for CAD: redo the model in Onshape or Fusion, both free for students and hobbyists.",
			evidence: tinkercad.map((link) => ({
				label: "Tinkercad link in the README",
				value: link.url,
				url: link.url,
			})),
		};
	}
	const models = modelFiles(read.roles);
	if (models.length === 0 && printedTerms(read.text).length === 0) {
		return {
			kind: "notApplicable",
			summary: "The project has no 3D model, so no CAD tool is in question.",
		};
	}
	return {
		kind: "met",
		summary: "The README has no link to Tinkercad.",
		evidence: [
			{
				label: "Model files",
				value: models.length === 0 ? "none found" : fileTypes(models),
			},
		],
	};
};

export const hardwarePartsChecks: Record<string, Check> = {
	"HW-CAD-MODIFIABLE": cadModifiable,
	"HW-3D-TECHNICAL": technical,
	"HW-CAD-TOOL": cadTool,
};
