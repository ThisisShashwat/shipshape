// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, readmeOf } from "../test-facts.ts";
import { lowLevelChecks } from "./lowlevel.ts";
import { noReleases, release } from "./test-releases.ts";

const run = (playableUrl: string, more: Partial<Facts>): Outcome =>
	runCheck(lowLevelChecks, "LOW-EMU-RELEASE", playableUrl, ["low-level"], more);

const releasesPage = "https://github.com/o/r/releases";
const labelsOf = (outcome: Outcome) =>
	"evidence" in outcome ? outcome.evidence.map((item) => item.label) : [];
const qemu = "# Os\n\n```sh\nqemu-system-x86_64 -cdrom os.iso\n```\n";

describe("LOW-EMU-RELEASE", () => {
	it("steps aside when there is no web link", () => {
		expect(run("", {}).kind).toBe("notApplicable");
	});

	it("asks, with the release files and the emulator command that names one, in the order of its question", () => {
		const outcome = run(releasesPage, {
			...release(["os.iso"], ["os.tar.gz"]),
			readme: readmeOf(qemu),
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{ value: "os.iso, os.tar.gz" },
				{
					value:
						"qemu-system-x86_64 -cdrom os.iso (names the release file os.iso)",
				},
			],
		});
		expect(labelsOf(outcome)).toEqual(
			ruleById.get("LOW-EMU-RELEASE")?.question?.evidence,
		);
	});

	it("reads a prompt and sudo before the command, and says when the command names no release file", () => {
		expect(
			run(releasesPage, {
				...release(["os.img"]),
				readme: readmeOf(
					"# Os\n\n```\n$ sudo qemu-system-arm -kernel other.elf\n```\n",
				),
			}),
		).toMatchObject({
			evidence: [
				{},
				{
					value:
						"$ sudo qemu-system-arm -kernel other.elf (names no file of the release)",
				},
			],
		});
	});

	it.each([
		"os.iso",
		"disk.img",
		"kernel.bin",
		"kernel.elf",
		"d.qcow2",
		"d.vhd",
		"d.rom",
	])("counts %s as a built image", (name) => {
		expect(
			run(releasesPage, { ...release([name]), readme: readmeOf("# Os\n") })
				.kind,
		).toBe("needsPerson");
	});

	it("asks, and says there is no emulator command, when the README gives none", () => {
		expect(
			run(releasesPage, { ...release(["os.iso"]), readme: readmeOf("# Os\n") }),
		).toMatchObject({
			kind: "needsPerson",
			evidence: [{}, { value: "none in the README" }],
		});
	});

	it("is not met for a release with only source, files that are no image, or no release", () => {
		const readme = readmeOf(qemu);
		expect(
			run(releasesPage, {
				...release(["os-source.zip"], ["notes.txt"]),
				readme,
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no built image"),
		});
		expect(run(releasesPage, { ...release(), readme }).kind).toBe("notMet");
		expect(run(releasesPage, { ...noReleases, readme })).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("There is no release"),
		});
	});

	it("is unavailable when the releases could not be read", () => {
		expect(
			run(releasesPage, { releases: failed({ reason: "rate-limited" }) }).kind,
		).toBe("unavailable");
	});

	it("is not met when the project runs in an emulator but the link is not the release", () => {
		expect(
			run("https://github.com/o/r", { readme: readmeOf(qemu) }),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("not a GitHub release"),
		});
		expect(
			run("https://o.github.io/r/", {
				readme: readmeOf("# Os\n\nRuns in QEMU or any emulator.\n"),
			}).kind,
		).toBe("notMet");
	});

	it("steps aside when nothing shows an emulator and the link is not a release", () => {
		expect(
			run("https://github.com/o/r", {
				readme: readmeOf("# Os\n\nA kernel.\n"),
			}),
		).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("GAME-NO-EMU-VIDEO"),
		});
	});
});
