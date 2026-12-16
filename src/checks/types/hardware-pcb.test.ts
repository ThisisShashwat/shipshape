// Synthetic: the files and READMEs are written by hand for each case.
import { describe, expect, it } from "vitest";
import type { Evidence } from "../../model/outcome.ts";
import { hardwarePcbChecks } from "./hardware-pcb.ts";
import { type HardwareCase, runHardware } from "./test-hardware.ts";

const run = (id: string, input: HardwareCase) =>
	runHardware(hardwarePcbChecks, id, input);

const evidenceOf = (outcome: ReturnType<typeof run>, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item: Evidence) => item.label === label)
		: undefined;

const kicad = ["board.kicad_pro", "board.kicad_sch", "board.kicad_pcb"];

describe("HW-PCB-FILES", () => {
	it("is met by the three KiCad files", () => {
		const outcome = run("HW-PCB-FILES", { paths: kicad });
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				"The KiCad project is in the repository: board.kicad_pro, board.kicad_sch, board.kicad_pcb.",
		});
	});

	it("is met by a KiCad 5 project (.pro, .sch and .kicad_pcb)", () => {
		expect(
			run("HW-PCB-FILES", {
				paths: ["interphase.kicad_pcb", "interphase.pro", "interphase.sch"],
			}).kind,
		).toBe("met");
	});

	it.each([
		[
			"the project file",
			["board.kicad_sch", "board.kicad_pcb"],
			"a project file (.kicad_pro)",
		],
		[
			"the schematic",
			["board.kicad_pro", "board.kicad_pcb"],
			"a schematic (.kicad_sch)",
		],
		[
			"the board",
			["board.kicad_pro", "board.kicad_sch"],
			"a board (.kicad_pcb)",
		],
	])("fails when %s is missing, and names it", (_, paths, missing) => {
		const outcome = run("HW-PCB-FILES", {
			paths,
			readme: "# Pad\n\nA macro pad with a custom PCB.\n",
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: `The KiCad project is missing ${missing}.`,
		});
		expect(evidenceOf(outcome, "Missing")?.value).toBe(missing);
	});

	it("fails Gerber files alone, which are not the editable project", () => {
		const outcome = run("HW-PCB-FILES", {
			paths: ["gerbers/top.gtl", "gerbers/bottom.gbl"],
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("not the editable PCB project"),
		});
	});

	it("fails a README that names a PCB when the repository has no project files", () => {
		expect(
			run("HW-PCB-FILES", { readme: "# Pad\n\nOrder the PCB from JLCPCB.\n" }),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"mentions a PCB, but the repository has no PCB project files",
			),
		});
	});

	it("reads an Eagle project, an Altium project and an EasyEDA export", () => {
		expect(run("HW-PCB-FILES", { paths: ["a.sch", "a.brd"] }).kind).toBe("met");
		expect(run("HW-PCB-FILES", { paths: ["a.PcbDoc"] })).toMatchObject({
			kind: "notMet",
			summary: "The Altium project is missing a schematic (.SchDoc).",
		});
		expect(run("HW-PCB-FILES", { paths: ["project.epro"] }).kind).toBe("met");
	});

	it("reads the project files of EasyEDA Pro 2 as an editable project too, with Gerbers beside it", () => {
		// The shape of a real project: an .eprj2 in a source folder and a zip of Gerbers.
		for (const project of [
			"PCB_Macro Pad_2.epro2",
			"Source files/Game controller.eprj2",
		]) {
			expect(
				run("HW-PCB-FILES", {
					paths: [project, "Fabrication files/Gerbers_revision1.zip"],
				}).kind,
				project,
			).toBe("met");
		}
	});

	it("reads the project folder of EasyEDA Pro 3, with its Gerbers beside it", () => {
		// The shape of two real projects (a keyboard, a USB hub): `.eprj3`, one file a sheet and the board.
		const project = "hardware/Hub/Hub.eprj3";
		const sheet = "hardware/Hub/sch/Schematic1/P1.esch2";
		const board = "hardware/Hub/pcb/PCB1.epcb2";
		const gerbers = "production/Gerber_Hub.zip";
		expect(
			run("HW-PCB-FILES", { paths: [project, sheet, board, gerbers] }),
		).toMatchObject({
			kind: "met",
			summary: `The EasyEDA project is in the repository: ${project}, ${sheet}, ${board}.`,
		});
		expect(
			run("HW-PCB-FILES", { paths: [project, sheet, gerbers] }),
		).toMatchObject({
			kind: "notMet",
			summary: "The EasyEDA project is missing a board (.epcb2).",
		});
	});

	it("reads EasyEDA's exported documents, and asks for the schematic a board-only export lacks", () => {
		// The shape of a real carrier board: the board's export, a Gerber zip and pictures of the BOM.
		const paths = [
			"PCB_PCB_TerraLink-Baseboard_2026-09-13.json",
			"Gerber.zip",
			"BOM.png",
		];
		expect(run("HW-PCB-FILES", { paths })).toMatchObject({
			kind: "notMet",
			summary:
				"The EasyEDA project is missing a schematic export (SCH_<name>_<date>.json).",
		});
		expect(
			run("HW-PCB-FILES", {
				paths: [...paths, "SCH_TerraLink-Baseboard_2026-09-13.json"],
			}).kind,
		).toBe("met");
	});

	it("steps aside for a project with no PCB", () => {
		expect(
			run("HW-PCB-FILES", {
				paths: ["code.py"],
				readme: "# Robot\n\nWired by hand, no PCB.\n",
			}).kind,
		).toBe("notApplicable");
	});

	it("says when the file list could not be read", () => {
		expect(
			run("HW-PCB-FILES", {
				more: {
					tree: {
						ok: false,
						why: { reason: "forbidden" },
						source: { label: "t", url: "u", readAt: "" },
					},
				},
			}),
		).toMatchObject({ kind: "unavailable", why: { reason: "forbidden" } });
	});
});

describe("HW-WIRING", () => {
	const electronics = "# Robot\n\nA robot with an Arduino and a servo.\n";

	it("steps aside when nothing shows electronics", () => {
		expect(
			run("HW-WIRING", {
				paths: ["case.stl"],
				readme: "# Stand\n\nA phone stand.\n",
			}),
		).toMatchObject({ kind: "notApplicable" });
	});

	// Measured on 10 Torque projects and 23 projects with a PCB: one mechanical project (a geared CVT)
	// listed a soldering station for its heat-set inserts, and no project relied on the word.
	it("steps aside for a mechanical project whose bill of materials lists a soldering iron", () => {
		expect(
			run("HW-WIRING", {
				paths: ["cad/gear.step", "BOM.csv"],
				readme: "# CVT\n\nA geared CVT, printed in PETG.\n",
				texts: {
					"BOM.csv":
						"Part,QTY,Cost (per)\nflanged bearing,3,5.99\nm4 heatset inserts,1,5.99\nsolder,1,29.99\n",
				},
			}),
		).toMatchObject({ kind: "notApplicable" });
	});

	it("still fails a soldered project that names a part to solder", () => {
		expect(
			run("HW-WIRING", {
				readme: "# Lamp\n\nSolder the LED strip to the driver.\n",
			}),
		).toMatchObject({ kind: "notMet" });
	});

	it("fails electronics with no PCB project and no diagram", () => {
		expect(run("HW-WIRING", { readme: electronics })).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no wiring diagram"),
		});
	});

	it.each([
		["a diagram image", ["docs/wiring.png"]],
		["a schematic PDF", ["schematic.pdf"]],
		["a Fritzing file", ["robot.fzz"]],
	])("asks a person when the repository has %s", (_, paths) => {
		const outcome = run("HW-WIRING", { paths, readme: electronics });
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceOf(outcome, "Diagram file")?.url).toBe(
			`https://github.com/o/r/blob/main/${paths[0]}`,
		);
	});

	it("counts a picture of the README that says it is a wiring diagram", () => {
		const outcome = run("HW-WIRING", {
			readme: `${electronics}\n![Wiring diagram](https://example.com/w.png)\n`,
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceOf(outcome, "Picture in the README")?.value).toBe(
			"https://example.com/w.png",
		);
	});

	it("treats a PCB with a partial project as electronics without a schematic", () => {
		expect(
			run("HW-WIRING", {
				paths: ["board.kicad_pcb"],
				readme: "# Pad\n\nA keyboard.\n",
			}),
		).toMatchObject({ kind: "notMet" });
	});

	describe("with a complete PCB project", () => {
		const bom = (text: string) => ({
			paths: [...kicad, "bom.csv"],
			texts: { "bom.csv": text },
		});

		it("steps aside when the bill of materials names nothing wired from off the board", () => {
			expect(
				run("HW-WIRING", bom("Part\nXIAO RP2040\nCherry MX switch\n")),
			).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("the schematic is the wiring"),
			});
		});

		it("steps aside when there is no bill of materials", () => {
			expect(run("HW-WIRING", { paths: kicad })).toMatchObject({
				kind: "notApplicable",
			});
		});

		it("asks a person about off-board parts with no diagram, and does not fail them", () => {
			expect(
				run("HW-WIRING", bom("Part\nXIAO RP2040\nLiPo battery\n")),
			).toMatchObject({
				kind: "needsPerson",
				summary: expect.stringContaining(
					"(battery, lipo). There is no wiring diagram",
				),
			});
		});

		it("asks a person when there is a diagram for the off-board parts", () => {
			const outcome = run("HW-WIRING", {
				...bom("Part\nXIAO RP2040\nOLED display\n"),
				paths: [...kicad, "bom.csv", "docs/wiring.svg"],
			});
			expect(outcome.kind).toBe("needsPerson");
			expect(
				evidenceOf(outcome, "Parts the BOM names that are wired to a board")
					?.value,
			).toBe("display, oled");
		});
	});
});
