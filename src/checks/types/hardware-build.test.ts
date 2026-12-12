// Synthetic: the files and READMEs are written by hand for each case.
import { describe, expect, it } from "vitest";
import type { Evidence } from "../../model/outcome.ts";
import { hardwareBuildChecks } from "./hardware-build.ts";
import { type HardwareCase, runHardware } from "./test-hardware.ts";

const run = (id: string, input: HardwareCase) =>
	runHardware(hardwareBuildChecks, id, input);

const evidenceOf = (outcome: ReturnType<typeof run>, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item: Evidence) => item.label === label)
		: undefined;

const pico = "# Pad\n\nA macro pad on a Raspberry Pi Pico (RP2040).\n";

describe("HW-FIRMWARE", () => {
	it("steps aside when nothing is programmable", () => {
		expect(
			run("HW-FIRMWARE", {
				paths: ["case.stl"],
				readme: "# Stand\n\nA phone stand.\n",
			}),
		).toMatchObject({ kind: "notApplicable" });
	});

	it.each([
		["an Arduino sketch", ["fw/fw.ino"]],
		["a PlatformIO project", ["platformio.ini", "src/main.cpp"]],
		["QMK files", ["keymaps/default/keymap.c", "rules.mk"]],
		["ZMK files", ["config/west.yml", "config/pad.keymap"]],
		["CircuitPython's code.py", ["code.py"]],
	])("is met by %s", (_, paths) => {
		const outcome = run("HW-FIRMWARE", { paths, readme: pico });
		expect(outcome.kind).toBe("met");
		expect(evidenceOf(outcome, "Programmable parts named")?.value).toBe(
			"rp2040; raspberry pi pico; pico",
		);
	});

	it("is met by firmware files even when the README names no programmable part", () => {
		expect(
			run("HW-FIRMWARE", { paths: ["fw.ino"], readme: "# Gadget\n" }).kind,
		).toBe("met");
	});

	it("is met by a C file that includes a chip's SDK, found by reading it", () => {
		const outcome = run("HW-FIRMWARE", {
			paths: ["src/main.c"],
			texts: { "src/main.c": '#include "pico/stdlib.h"\nint main() {}\n' },
			readme: pico,
		});
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("src/main.c"),
		});
	});

	it("fails when the only C file is a program for a computer", () => {
		expect(
			run("HW-FIRMWARE", {
				paths: ["tools/main.c"],
				texts: { "tools/main.c": "#include <stdio.h>\nint main() {}\n" },
				readme: pico,
			}).kind,
		).toBe("notMet");
	});

	it("is met by a main.py that imports a board library, and by one the README calls MicroPython", () => {
		expect(
			run("HW-FIRMWARE", {
				paths: ["main.py"],
				texts: { "main.py": "import machine\nled = machine.Pin(25)\n" },
				readme: pico,
			}).kind,
		).toBe("met");
		expect(
			run("HW-FIRMWARE", {
				paths: ["main.py"],
				texts: { "main.py": "print('hi')\n" },
				readme: `${pico}\nThe code is MicroPython.\n`,
			}).kind,
		).toBe("met");
	});

	it("fails parts with no firmware at all, and says a design may be basic and untested", () => {
		expect(run("HW-FIRMWARE", { readme: pico })).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("basic, untested version is fine"),
		});
	});

	it("warns when only compiled firmware is there, and asks for the source", () => {
		const outcome = run("HW-FIRMWARE", {
			paths: ["build/pad.uf2"],
			readme: pico,
		});
		expect(outcome).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("the source is needed too"),
		});
		expect(evidenceOf(outcome, "Compiled firmware")?.value).toBe(
			"build/pad.uf2",
		);
	});

	it("says it could not tell when the source files could not be read", () => {
		expect(
			run("HW-FIRMWARE", {
				paths: ["src/main.c"],
				hardwareFailed: { reason: "timeout" },
				readme: pico,
			}),
		).toMatchObject({
			kind: "unavailable",
			why: { reason: "timeout" },
		});
		expect(
			run("HW-FIRMWARE", {
				paths: ["src/main.c"],
				texts: { "src/main.c": { reason: "too-large" } },
				readme: pico,
			}),
		).toMatchObject({ kind: "unavailable", why: { reason: "too-large" } });
	});

	it("finds the programmable part in the bill of materials", () => {
		expect(
			run("HW-FIRMWARE", {
				paths: ["bom.csv"],
				texts: { "bom.csv": "Part\nSeeed Studio XIAO RP2040\n" },
				readme: "# Gadget\n",
			}).kind,
		).toBe("notMet");
	});

	it("counts a keyboard as programmable only with a PCB", () => {
		const keyboard = "# Board\n\nA mechanical keyboard.\n";
		expect(
			run("HW-FIRMWARE", { paths: ["board.kicad_pcb"], readme: keyboard }).kind,
		).toBe("notMet");
		expect(
			run("HW-FIRMWARE", { paths: ["case.stl"], readme: keyboard }).kind,
		).toBe("notApplicable");
	});
});

describe("HW-README-BUILD", () => {
	it("asks a person, with the build section as evidence", () => {
		const outcome = run("HW-README-BUILD", {
			readme: `${pico}\n## Assembly\n\nSolder the switches, then flash the firmware with BOOTSEL.\n`,
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining('has a build section ("Assembly")'),
		});
		expect(evidenceOf(outcome, "The build section")?.value).toBe(
			'"Assembly" (9 words)',
		);
		expect(evidenceOf(outcome, "Flashing steps found")?.value).toBe(
			"flash; bootsel",
		);
		expect(evidenceOf(outcome, "What the project is")?.value).toContain(
			"macro pad",
		);
	});

	it("asks a person even with no build section, and says so", () => {
		const outcome = run("HW-README-BUILD", { readme: pico });
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("no section headed build"),
		});
		expect(evidenceOf(outcome, "The build section")?.value).toBe(
			"no section headed build, assembly, steps or flashing",
		);
	});

	it("shows the print settings it finds", () => {
		const outcome = run("HW-README-BUILD", {
			readme: "# Case\n\n## Build\n\nPrint in PETG with 20% infill.\n",
		});
		expect(evidenceOf(outcome, "Print settings")?.value).toBe("infill; petg");
	});

	it("steps aside with no README, and says when it could not be read", () => {
		expect(run("HW-README-BUILD", { readme: null }).kind).toBe("notApplicable");
		expect(
			run("HW-README-BUILD", {
				more: {
					readme: {
						ok: false,
						why: { reason: "timeout" },
						source: { label: "r", url: "u", readAt: "" },
					},
				},
			}).kind,
		).toBe("unavailable");
	});
});

describe("HW-PHOTO", () => {
	it("is met by a picture", () => {
		expect(
			run("HW-PHOTO", { readme: "# Pad\n\n![The build](docs/build.jpg)\n" }),
		).toMatchObject({
			kind: "met",
			summary: "The README shows the project in 1 picture.",
		});
	});

	it("is not met with no picture, or with only badges", () => {
		expect(run("HW-PHOTO", { readme: "# Pad\n" })).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no picture of the hardware or model"),
		});
		const badges = run("HW-PHOTO", {
			readme:
				"# Pad\n\n![build](https://img.shields.io/badge/build-passing-green)\n",
		});
		expect(badges.kind).toBe("notMet");
		expect(evidenceOf(badges, "Pictures in the README")?.value).toBe(
			"only badges",
		);
	});

	it("steps aside with no README", () => {
		expect(run("HW-PHOTO", { readme: null }).kind).toBe("notApplicable");
	});
});

describe("HW-COMPLETE", () => {
	const good = {
		paths: [
			"bom.csv",
			"board.kicad_pro",
			"board.kicad_sch",
			"board.kicad_pcb",
			"case.step",
			"case.stl",
			"fw/pad.ino",
		],
		texts: { "bom.csv": "Part,Qty\nSeeed Studio XIAO RP2040,1\n" },
		readme: `${pico}\n## Build\n\nPrint the case, solder, flash.\n`,
	};

	it("asks a person when no rule found anything missing, with each rule's result", () => {
		const outcome = run("HW-COMPLETE", good);
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceOf(outcome, "HW-BOM")?.value).toBe("met");
		expect(evidenceOf(outcome, "HW-BOM-ALL")?.value).toBe(
			"a person has to answer",
		);
		expect(evidenceOf(outcome, "HW-FIRMWARE")?.value).toBe("met");
		expect(evidenceOf(outcome, "HW-WIRING")?.value).toBe("not applicable");
		expect(outcome).toMatchObject({
			summary: expect.stringContaining("2 rules still need a person's answer"),
		});
	});

	it("fails, naming the rules, when a hardware rule is not met", () => {
		const outcome = run("HW-COMPLETE", { ...good, paths: ["fw/pad.ino"] });
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary:
				"The repository is not complete: these hardware rules are not met (HW-BOM, HW-WIRING).",
		});
	});

	it("does not count the recommended rules", () => {
		const outcome = run("HW-COMPLETE", good);
		expect(evidenceOf(outcome, "HW-PHOTO")).toBeUndefined();
		expect(evidenceOf(outcome, "HW-BOM-DETAILS")).toBeUndefined();
	});

	it("says when the file list could not be read", () => {
		const outcome = run("HW-COMPLETE", {
			more: {
				tree: {
					ok: false,
					why: { reason: "timeout" },
					source: { label: "t", url: "u", readAt: "" },
				},
			},
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(evidenceOf(outcome, "HW-BOM")?.value).toBe("could not be read");
	});
});
