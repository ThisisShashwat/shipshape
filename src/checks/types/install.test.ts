// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { ProjectType } from "../../model/project-type.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, readmeOf } from "../test-facts.ts";
import { installChecks } from "./install.ts";
import { noReleases, release } from "./test-releases.ts";

const labels = ruleById.get("INSTALL-STEPS")?.question?.evidence ?? [];

const run = (
	more: Partial<Facts>,
	types: ProjectType[] = ["game-download"],
): Outcome =>
	runCheck(
		installChecks,
		"INSTALL-STEPS",
		"https://github.com/o/r/releases",
		types,
		more,
	);

const value = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

function asked(outcome: Outcome) {
	expect(outcome.kind, JSON.stringify(outcome)).toBe("needsPerson");
	if (outcome.kind !== "needsPerson") throw new Error("expected a question");
	expect(outcome.evidence.map((item) => item.label)).toEqual(labels);
	return outcome;
}

const gatekeeper =
	"# Game\n\nOn macOS, right-click the app and choose Open: Gatekeeper warns about an unidentified developer.\n";

describe("INSTALL-STEPS", () => {
	it("does not apply when nothing needs special steps", () => {
		for (const more of [
			{
				...release(["game-linux.tar.gz"]),
				readme: readmeOf("# Game\n\nPlay it.\n"),
			},
			{ ...noReleases, readme: readmeOf("# Game\n\nPlay it.\n") },
		]) {
			expect(run(more).kind).toBe("notApplicable");
		}
	});

	it.each([
		[
			"an unsigned Windows installer",
			"setup.exe",
			"an unsigned installer or app (setup.exe)",
		],
		[
			"a macOS disk image",
			"game.dmg",
			"an unsigned installer or app (game.dmg)",
		],
		["an Android package", "game.apk", "a file to sideload (game.apk)"],
		["a ROM", "game.gb", "a ROM, firmware or disk image (game.gb)"],
		[
			"a firmware image",
			"game.uf2",
			"a ROM, firmware or disk image (game.uf2)",
		],
	])(
		"sees %s as a trigger, and asks when the README has no steps",
		(_name, file, trigger) => {
			const outcome = asked(
				run({
					...release([file]),
					readme: readmeOf("# Game\n\nA small game.\n"),
				}),
			);
			expect(value(outcome, "Triggers found")).toBe(trigger);
			expect(value(outcome, "Matching README text found")).toBe("none");
		},
	);

	it("is met when the README has words about opening an unsigned app", () => {
		const outcome = run({
			...release(["game.dmg"]),
			readme: readmeOf(gatekeeper),
		});
		expect(outcome).toMatchObject({ kind: "met" });
		expect(value(outcome, "Matching README text found")).toContain(
			"gatekeeper",
		);
		expect(value(outcome, "Matching README text found")).toContain(
			"right click",
		);
	});

	it.each([
		[
			"sideloading",
			"game.apk",
			"# G\n\nAllow unknown sources, then sideload the APK.\n",
			"sideload",
		],
		[
			"an emulator",
			"game.gb",
			"# G\n\nPlay it in the mGBA emulator.\n",
			"emulator",
		],
		[
			"flashing",
			"game.uf2",
			"# G\n\nHold BOOTSEL and flash the board.\n",
			"flash",
		],
	])("is met when the README mentions %s", (_name, file, markdown, word) => {
		const outcome = run({ ...release([file]), readme: readmeOf(markdown) });
		expect(outcome.kind).toBe("met");
		expect(value(outcome, "Matching README text found")).toContain(word);
	});

	it("takes words in the README as a trigger too, and then wants steps", () => {
		const bare = run({
			...noReleases,
			readme: readmeOf("# G\n\nNeeds a jailbroken device.\n"),
		});
		expect(asked(bare)).toBeDefined();
		expect(value(bare, "Triggers found")).toContain(
			'the README mentions "jailbroken"',
		);
		expect(
			run({
				...noReleases,
				readme: readmeOf(
					"# G\n\nNeeds a jailbroken device. Use AltStore to sideload it.\n",
				),
			}).kind,
		).toBe("met");
	});

	it("only warns for a desktop app, where the steps are suggested", () => {
		const outcome = run(
			{ ...release(["app.exe"]), readme: readmeOf("# App\n\nA small app.\n") },
			["desktop-app"],
		);
		expect(outcome).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("only suggest them"),
		});
		// A project that is also a game for download is held to the requirement.
		asked(
			run(
				{
					...release(["app.exe"]),
					readme: readmeOf("# App\n\nA small app.\n"),
				},
				["desktop-app", "game-download"],
			),
		);
	});

	it("asks, and says there is no README, when there is none", () => {
		const outcome = asked(
			run({
				...release(["game.exe"]),
				readme: failed({ reason: "not-found" }),
			}),
		);
		expect(value(outcome, "Matching README text found")).toBe(
			"the repository has no README",
		);
	});

	it("lists a few triggers and counts the rest", () => {
		const outcome = asked(
			run({
				...release(["a.exe"], ["b.dmg"], ["c.apk"], ["d.gb"]),
				readme: readmeOf("# G\n\nA game.\n"),
			}),
		);
		expect(value(outcome, "Triggers found")).toContain("and 1 more");
	});

	it("needs a person when the releases could not be read", () => {
		expect(run({ releases: failed({ reason: "rate-limited" }) })).toMatchObject(
			{
				kind: "unavailable",
			},
		);
	});
});
