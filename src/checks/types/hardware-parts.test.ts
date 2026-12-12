// Synthetic: the files and READMEs are written by hand for each case.
import { describe, expect, it } from "vitest";
import type { Evidence } from "../../model/outcome.ts";
import { hardwarePartsChecks } from "./hardware-parts.ts";
import { type HardwareCase, runHardware } from "./test-hardware.ts";

const run = (id: string, input: HardwareCase) =>
	runHardware(hardwarePartsChecks, id, input);

const evidenceOf = (outcome: ReturnType<typeof run>, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item: Evidence) => item.label === label)
		: undefined;

describe("HW-CAD-MODIFIABLE", () => {
	it("fails an STL with no source next to it", () => {
		const outcome = run("HW-CAD-MODIFIABLE", {
			paths: ["case/top.stl", "case/bottom.stl"],
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("meshes only"),
		});
		expect(evidenceOf(outcome, "3D-printed parts")?.value).toBe(
			"2 mesh files: .stl (2)",
		);
		expect(evidenceOf(outcome, "Editable models")?.value).toBe("none");
	});

	it.each([
		["a STEP file", "case/case.step"],
		["a Fusion file", "case.f3d"],
		["a FreeCAD file", "case.FCStd"],
		["an OpenSCAD file", "case.scad"],
		["a Blender file", "case.blend"],
	])("is met by %s beside the mesh", (_, source) => {
		expect(run("HW-CAD-MODIFIABLE", { paths: ["case.stl", source] }).kind).toBe(
			"met",
		);
	});

	it("is met by an Onshape or Fusion link in the README", () => {
		for (const link of [
			"https://cad.onshape.com/documents/abc",
			"https://a360.co/3xyz",
		]) {
			expect(
				run("HW-CAD-MODIFIABLE", {
					paths: ["case.stl"],
					readme: `# Pad\n\nThe [model](${link}) is on the web.\n`,
				}).kind,
			).toBe("met");
		}
	});

	it("fails a README that mentions printing when there are no model files at all", () => {
		expect(
			run("HW-CAD-MODIFIABLE", {
				readme: "# Pad\n\nThe 3D printed enclosure holds the board.\n",
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no model files at all"),
		});
	});

	it("steps aside when nothing is printed", () => {
		expect(
			run("HW-CAD-MODIFIABLE", {
				paths: ["board.kicad_pcb", "case.step"],
				readme: "# Pad\n\nIn that case, use a different one.\n",
			}),
		).toMatchObject({ kind: "notApplicable" });
	});

	it("says when the file list could not be read", () => {
		expect(
			run("HW-CAD-MODIFIABLE", {
				more: {
					tree: {
						ok: false,
						why: { reason: "timeout" },
						source: { label: "t", url: "u", readAt: "" },
					},
				},
			}).kind,
		).toBe("unavailable");
	});
});

describe("HW-3D-TECHNICAL", () => {
	const models = "# Stand\n\nA stand for a phone.\n";

	it("steps aside for a project that is more than models", () => {
		expect(
			run("HW-3D-TECHNICAL", {
				paths: ["case.stl", "bom.csv"],
				readme: models,
			}).kind,
		).toBe("notApplicable");
		expect(
			run("HW-3D-TECHNICAL", {
				paths: ["case.stl"],
				readme: "# Case\n\nA case for an Arduino.\n",
			}).kind,
		).toBe("notApplicable");
	});

	it.each([
		["a STEP file", ["stand.stl", "stand.step"]],
		["a Fusion file", ["stand.f3d"]],
		["a FreeCAD file", ["stand.FCStd"]],
	])("passes a models-only project with %s", (_, paths) => {
		expect(run("HW-3D-TECHNICAL", { paths, readme: models })).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("technical in process"),
		});
	});

	it("passes a models-only project with an Onshape link", () => {
		expect(
			run("HW-3D-TECHNICAL", {
				paths: ["stand.stl"],
				readme:
					"# Stand\n\nMade in [Onshape](https://cad.onshape.com/documents/abc).\n",
			}).kind,
		).toBe("met");
	});

	it("asks a person about Blender, STL or OBJ files alone, and shows the file types", () => {
		const outcome = run("HW-3D-TECHNICAL", {
			paths: ["figure.blend", "figure.stl", "base.stl"],
			readme: models,
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceOf(outcome, "File types found")?.value).toBe(
			".stl (2), .blend (1)",
		);
	});

	it("does not take Blender for CAD source", () => {
		expect(
			run("HW-3D-TECHNICAL", { paths: ["figure.blend"], readme: models }).kind,
		).toBe("needsPerson");
	});
});

describe("HW-CAD-TOOL", () => {
	it("fails a Tinkercad link, and names Onshape and Fusion", () => {
		const outcome = run("HW-CAD-TOOL", {
			paths: ["case.stl"],
			readme:
				"# Pad\n\nThe case is on [Tinkercad](https://www.tinkercad.com/things/abc).\n",
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Onshape or Fusion"),
		});
		expect(evidenceOf(outcome, "Tinkercad link in the README")?.url).toBe(
			"https://www.tinkercad.com/things/abc",
		);
	});

	it("fails a bare Tinkercad address too", () => {
		expect(
			run("HW-CAD-TOOL", {
				readme: "# Pad\n\nModel: https://www.tinkercad.com/things/abc\n",
			}).kind,
		).toBe("notMet");
	});

	it("is met by a model with no Tinkercad link, and shows the file types", () => {
		const outcome = run("HW-CAD-TOOL", { paths: ["case.step", "case.stl"] });
		expect(outcome.kind).toBe("met");
		expect(evidenceOf(outcome, "Model files")?.value).toBe(
			".stl (1), .step (1)",
		);
	});

	it("steps aside when there is no 3D model", () => {
		expect(
			run("HW-CAD-TOOL", { paths: ["board.kicad_pcb"], readme: "# Pad\n" }),
		).toMatchObject({ kind: "notApplicable" });
	});
});
