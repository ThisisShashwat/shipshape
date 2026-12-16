// The hardware rules on two recorded repositories, through gather and run:
// - fixtures/Durburz__interphase: a KiCad 5 keyboard with no bill of materials and its firmware in
//   another repository;
// - fixtures/draarivpatel-ui__hackpad: a macropad with a KiCad 8 project, a CSV bill of materials,
//   CircuitPython firmware and three STL files beside an OpenSCAD source.
import { describe, expect, it } from "vitest";
import { schematicValues } from "../analyse/hardware.ts";
import { fixtureFolder, loadFixtures } from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

async function check(slug: string) {
	const transport = await loadFixtures([fixtureFolder(slug)]);
	const [owner, repo] = slug.split("__");
	const { report, facts } = await checkSubmission(
		{ codeUrl: `https://github.com/${owner}/${repo}`, playableUrl: "" },
		transport,
		options,
	);
	const results = report.results.filter((result) =>
		result.ruleId.startsWith("HW-"),
	);
	return {
		report,
		facts,
		transport,
		results,
		statuses: Object.fromEntries(
			results.map((result) => [result.ruleId, result.status]),
		),
		result: (id: string) => results.find((found) => found.ruleId === id),
	};
}

const evidence = (
	result: { evidence: { label: string; value: string }[] } | undefined,
	label: string,
) => result?.evidence.find((item) => item.label === label)?.value;

describe("the hardware rules on a recorded KiCad 5 keyboard", () => {
	it("gives every hardware rule a result, and the project type is hardware", async () => {
		const { report, results } = await check("Durburz__interphase");
		expect(report.types.chosen).toEqual(["hardware"]);
		expect(results).toHaveLength(13);
		expect(report.notImplemented.filter((id) => id.startsWith("HW-"))).toEqual(
			[],
		);
	});

	it("reads its one KiCad 5 schematic, the only hardware file the tree holds of the kinds it reads", async () => {
		const { facts, transport } = await check("Durburz__interphase");
		expect(facts.hardware?.ok && Object.keys(facts.hardware.value)).toEqual([
			"interphase.sch",
		]);
		// The two reads run at the same time, so the order they are asked in is not a rule.
		expect(
			transport.requested
				.filter((url) => url.includes("raw.githubusercontent"))
				.sort(),
		).toEqual(
			[
				"https://raw.githubusercontent.com/Durburz/interphase/master/interphase.sch",
				"https://raw.githubusercontent.com/Durburz/interphase/master/.gitmodules",
			].sort(),
		);
	});

	it("reads the values out of the real KiCad 5 schematic, and not the power symbols", async () => {
		const { facts } = await check("Durburz__interphase");
		const file = facts.hardware?.ok
			? facts.hardware.value["interphase.sch"]
			: undefined;
		const values = file?.ok ? schematicValues(file.text) : [];
		expect(values).toEqual(
			expect.arrayContaining(["MCP1640", "10µF", "MOM-SPST", "Core51822B"]),
		);
		expect(values).not.toContain("GND");
		expect(values).not.toContain("+3.3V");
	});

	it("decides each rule from the files and the README", async () => {
		const { statuses } = await check("Durburz__interphase");
		expect(statuses).toEqual({
			"HW-BOM": "fail",
			"HW-BOM-ALL": "na",
			"HW-BOM-SPECIFIC": "na",
			"HW-BOM-DETAILS": "na",
			// A KiCad 5 project: .kicad_pcb, .pro and .sch.
			"HW-PCB-FILES": "pass",
			// The PCB project is complete and there is no BOM to name off-board parts.
			"HW-WIRING": "na",
			"HW-CAD-MODIFIABLE": "na",
			// A keyboard with a PCB is programmable, and its firmware is in another repository.
			"HW-FIRMWARE": "fail",
			"HW-README-BUILD": "review",
			"HW-3D-TECHNICAL": "na",
			"HW-CAD-TOOL": "na",
			"HW-COMPLETE": "fail",
			"HW-PHOTO": "pass",
		});
	});

	it("says in the summary what it found of the PCB", async () => {
		const { result } = await check("Durburz__interphase");
		expect(result("HW-PCB-FILES")?.summary).toBe(
			"The KiCad project is in the repository: interphase.pro, interphase.sch, interphase.kicad_pcb.",
		);
	});
});

describe("the hardware rules on a recorded macropad with a bill of materials", () => {
	it("reads the bill of materials, the schematic and the firmware, and nothing else", async () => {
		const { facts, transport } = await check("draarivpatel-ui__hackpad");
		expect(facts.types.chosen).toContain("hardware");
		expect(facts.hardware?.ok && Object.keys(facts.hardware.value)).toEqual([
			"pcb/bom.csv",
			"pcb/aarivpad.kicad_sch",
			"firmware/code.py",
		]);
		expect(transport.unrecorded).toEqual([]);
	});

	it("decides each rule from the real files", async () => {
		const { statuses } = await check("draarivpatel-ui__hackpad");
		expect(statuses).toEqual({
			"HW-BOM": "pass",
			"HW-BOM-ALL": "review",
			"HW-BOM-SPECIFIC": "pass",
			// The CSV has a quantity column and a supplier column, but no price.
			"HW-BOM-DETAILS": "warn",
			"HW-PCB-FILES": "pass",
			// The BOM names an OLED display module: a person says whether it is wired on.
			"HW-WIRING": "review",
			// Three STL files beside an OpenSCAD source.
			"HW-CAD-MODIFIABLE": "pass",
			"HW-FIRMWARE": "pass",
			"HW-README-BUILD": "review",
			"HW-3D-TECHNICAL": "na",
			"HW-CAD-TOOL": "pass",
			"HW-COMPLETE": "review",
			"HW-PHOTO": "pass",
		});
	});

	it("names the columns the real CSV has and lacks", async () => {
		const { result } = await check("draarivpatel-ui__hackpad");
		expect(result("HW-BOM-DETAILS")?.summary).toBe(
			"pcb/bom.csv does not give a price for each part.",
		);
		expect(evidence(result("HW-BOM-DETAILS"), "Columns")).toBe(
			"a quantity: yes\na price: no\na place to buy it: yes",
		);
		expect(evidence(result("HW-BOM"), "Bill of materials")).toBe(
			"pcb/bom.csv, 8 lines",
		);
	});

	it("reads the values out of the real KiCad 8 schematic and finds the BOM mentions them", async () => {
		const { result } = await check("draarivpatel-ui__hackpad");
		expect(
			evidence(
				result("HW-BOM-ALL"),
				"Values in the schematic that the BOM does not mention",
			),
		).toBe("none (14 values checked)");
		// "CircuitPython" is the firmware's language, not a part the BOM should list.
		expect(
			evidence(
				result("HW-BOM-ALL"),
				"Parts the README names that the BOM does not",
			),
		).not.toContain("circuitpython");
	});

	it("reads the parts out of the real CircuitPython firmware and shows the ones the BOM does not mention", async () => {
		const { result } = await check("draarivpatel-ui__hackpad");
		expect(
			evidence(
				result("HW-BOM-ALL"),
				"Parts the firmware names that the BOM does not mention",
			),
		).toBe("none (6 parts checked)");
	});

	it("takes both the CSV and the README table for the bill of materials, and prefers the file", async () => {
		const { result } = await check("draarivpatel-ui__hackpad");
		expect(result("HW-BOM")?.evidence.map((item) => item.value)).toEqual([
			"pcb/bom.csv, 8 lines",
			'the README\'s "Bill of Materials (Hackpad Kit Compatible)" section, 8 lines',
		]);
		expect(result("HW-BOM-SPECIFIC")?.summary).toContain("pcb/bom.csv");
	});
});
