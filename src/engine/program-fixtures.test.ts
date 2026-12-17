// The program packs on the recorded repositories, through gather and runProgram. A rule that no
// recording shows both ways has its other side shown by a synthetic variation of a recording (a
// recorded repository with one file added or one fact changed), named as such.
import { beforeAll, describe, expect, it } from "vitest";
import { classifyUrl } from "../analyse/classify.ts";
import { summariseReadme } from "../analyse/readme.ts";
import { programById } from "../catalogue/programs/index.ts";
import { fixtureFolder, loadFixtures } from "../fetch/fixture-disk.ts";
import type { Facts } from "../model/facts.ts";
import type { Status } from "../model/outcome.ts";
import { gather } from "./gather.ts";
import { runProgram } from "./program.ts";

const slugs = [
	"Durburz__interphase",
	"FIXITPIXEL__Trendify",
	"SydX-pages__tuido",
	"ThisisShashwat__shipshape",
	"Yogesh-9680__Todo-app",
	"draarivpatel-ui__hackpad",
	"ednanf__react-swiftstacks",
	"ramazancetinkaya__snake-game",
];

const gathered = new Map<string, Facts>();

beforeAll(async () => {
	for (const slug of slugs) {
		const transport = await loadFixtures([fixtureFolder(slug)]);
		const [owner, repo] = slug.split("__");
		gathered.set(
			slug,
			await gather(
				{ codeUrl: `https://github.com/${owner}/${repo}`, playableUrl: "" },
				transport,
				{ now: () => new Date("2026-12-12T12:00:00Z") },
			),
		);
	}
});

function facts(slug: string): Facts {
	const found = gathered.get(slug);
	if (!found) throw new Error(`${slug} was not gathered`);
	return found;
}

/** The status of one rule of a pack on facts. */
function statusOf(packId: string, ruleId: string, on: Facts): Status {
	const pack = programById.get(packId);
	if (!pack) throw new Error(`no pack ${packId}`);
	const result = runProgram(pack, on).results.find((r) => r.ruleId === ruleId);
	if (!result) throw new Error(`no rule ${ruleId}`);
	return result.status;
}

// [pack, rule, recorded repository, expected status]
const onRecordings: [string, string, string, Status][] = [
	// plain HTML, CSS and JS: a snake game and a macropad's page pass, a TypeScript web app fails
	["spud", "PROG-SPUD-1", "ramazancetinkaya__snake-game", "pass"],
	["spud", "PROG-SPUD-1", "ThisisShashwat__shipshape", "fail"],
	["spud", "PROG-SPUD-2", "ramazancetinkaya__snake-game", "pass"],
	["spud", "PROG-SPUD-2", "FIXITPIXEL__Trendify", "fail"],
	["spud", "PROG-SPUD-3", "ramazancetinkaya__snake-game", "pass"],
	["spud", "PROG-SPUD-3", "Yogesh-9680__Todo-app", "fail"],
	["spud", "PROG-SPUD-4", "SydX-pages__tuido", "pass"],
	["spud", "PROG-SPUD-4", "ramazancetinkaya__snake-game", "fail"],
	["spud", "PROG-SPUD-5", "SydX-pages__tuido", "pass"],
	["spud", "PROG-SPUD-5", "ramazancetinkaya__snake-game", "warn"],
	["macondo", "PROG-MACONDO-1", "draarivpatel-ui__hackpad", "pass"],
	["macondo", "PROG-MACONDO-1", "ThisisShashwat__shipshape", "warn"],
	["macondo", "PROG-MACONDO-2", "FIXITPIXEL__Trendify", "pass"],
	["macondo", "PROG-MACONDO-2", "ramazancetinkaya__snake-game", "warn"],
	["macondo", "PROG-MACONDO-2", "draarivpatel-ui__hackpad", "na"],
	["macondo", "PROG-MACONDO-3", "draarivpatel-ui__hackpad", "pass"],
	["macondo", "PROG-MACONDO-3", "Durburz__interphase", "warn"],
	["macondo", "PROG-MACONDO-3", "ramazancetinkaya__snake-game", "na"],
	["macondo", "PROG-MACONDO-4", "draarivpatel-ui__hackpad", "warn"],
	["horizons", "PROG-HORIZONS-1", "draarivpatel-ui__hackpad", "warn"],
	["horizons", "PROG-HORIZONS-2", "draarivpatel-ui__hackpad", "warn"],
	["horizons", "PROG-HORIZONS-2", "ramazancetinkaya__snake-game", "na"],
	["horizons", "PROG-HORIZONS-3", "draarivpatel-ui__hackpad", "na"],
	["horizons", "PROG-HORIZONS-4", "draarivpatel-ui__hackpad", "warn"],
	["horizons", "PROG-HORIZONS-4", "ramazancetinkaya__snake-game", "na"],
	["hackcraft", "PROG-HACKCRAFT-1", "ramazancetinkaya__snake-game", "na"],
	["hackcraft", "PROG-HACKCRAFT-2", "ThisisShashwat__shipshape", "pass"],
	["twisted", "PROG-TWISTED-1", "ThisisShashwat__shipshape", "na"],
	["twisted", "PROG-TWISTED-1", "draarivpatel-ui__hackpad", "na"],
	["polygon", "PROG-POLYGON-1", "ThisisShashwat__shipshape", "warn"],
	["polygon", "PROG-POLYGON-2", "ramazancetinkaya__snake-game", "pass"],
	["polygon", "PROG-POLYGON-2", "FIXITPIXEL__Trendify", "warn"],
	// plain HTML and CSS: a page with a script and a JavaScript majority fails, a repository with
	// no script file passes; a CSS file and a picture are advised, so their absence only warns
	["boba", "PROG-BOBA-1", "ramazancetinkaya__snake-game", "fail"],
	["boba", "PROG-BOBA-1", "ThisisShashwat__shipshape", "fail"],
	["boba", "PROG-BOBA-2", "ramazancetinkaya__snake-game", "fail"],
	["boba", "PROG-BOBA-2", "Durburz__interphase", "pass"],
	["boba", "PROG-BOBA-3", "ramazancetinkaya__snake-game", "pass"],
	["boba", "PROG-BOBA-3", "Durburz__interphase", "warn"],
	["boba", "PROG-BOBA-4", "draarivpatel-ui__hackpad", "pass"],
	["boba", "PROG-BOBA-4", "ramazancetinkaya__snake-game", "warn"],
	// a page of HTML, CSS and JavaScript passes, a TypeScript project and one that needs React fail
	["swirl", "PROG-SWIRL-1", "ramazancetinkaya__snake-game", "pass"],
	["swirl", "PROG-SWIRL-1", "ThisisShashwat__shipshape", "fail"],
	["swirl", "PROG-SWIRL-2", "ramazancetinkaya__snake-game", "pass"],
	["swirl", "PROG-SWIRL-2", "FIXITPIXEL__Trendify", "fail"],
	["swirl", "PROG-SWIRL-3", "ramazancetinkaya__snake-game", "pass"],
	["swirl", "PROG-SWIRL-4", "ramazancetinkaya__snake-game", "pass"],
	["swirl", "PROG-SWIRL-4", "Durburz__interphase", "warn"],
	["swirl", "PROG-SWIRL-5", "draarivpatel-ui__hackpad", "pass"],
	["swirl", "PROG-SWIRL-5", "ramazancetinkaya__snake-game", "warn"],
	["swirl", "PROG-SWIRL-6", "Yogesh-9680__Todo-app", "pass"],
	["swirl", "PROG-SWIRL-6", "ramazancetinkaya__snake-game", "warn"],
	// no CSS: a page with a stylesheet fails, a repository with none passes
	["flavorless", "PROG-FLAVORLESS-1", "ramazancetinkaya__snake-game", "fail"],
	["flavorless", "PROG-FLAVORLESS-1", "Durburz__interphase", "pass"],
	["flavorless", "PROG-FLAVORLESS-2", "ramazancetinkaya__snake-game", "fail"],
	["flavorless", "PROG-FLAVORLESS-2", "ThisisShashwat__shipshape", "fail"],
	// hardware: the macropad has a CSV bill of materials, a BOM heading, a picture and Gerber files
	// but only STL files, the KiCad project without a bill of materials has neither Gerbers nor a BOM
	// heading, and a game is not a hardware project
	["fabricate", "PROG-FABRICATE-1", "draarivpatel-ui__hackpad", "pass"],
	["fabricate", "PROG-FABRICATE-1", "Durburz__interphase", "fail"],
	["fabricate", "PROG-FABRICATE-1", "ramazancetinkaya__snake-game", "na"],
	["fabricate", "PROG-FABRICATE-2", "draarivpatel-ui__hackpad", "fail"],
	["fabricate", "PROG-FABRICATE-3", "draarivpatel-ui__hackpad", "pass"],
	["fabricate", "PROG-FABRICATE-3", "Durburz__interphase", "fail"],
	["fabricate", "PROG-FABRICATE-4", "draarivpatel-ui__hackpad", "pass"],
	["fabricate", "PROG-FABRICATE-4", "Durburz__interphase", "fail"],
	["fabricate", "PROG-FABRICATE-5", "draarivpatel-ui__hackpad", "pass"],
	// the same two repositories against the recommendations of Fallen
	["fallen", "PROG-FALLEN-1", "draarivpatel-ui__hackpad", "warn"],
	["fallen", "PROG-FALLEN-1", "ramazancetinkaya__snake-game", "na"],
	["fallen", "PROG-FALLEN-2", "draarivpatel-ui__hackpad", "warn"],
	["fallen", "PROG-FALLEN-3", "draarivpatel-ui__hackpad", "pass"],
	["fallen", "PROG-FALLEN-3", "Durburz__interphase", "warn"],
	["fallen", "PROG-FALLEN-4", "draarivpatel-ui__hackpad", "pass"],
	["fallen", "PROG-FALLEN-4", "Durburz__interphase", "warn"],
	["fallen", "PROG-FALLEN-5", "Durburz__interphase", "pass"],
	// and against Torque: the macropad lacks only a STEP file, the KiCad project lacks all three files
	["torque", "PROG-TORQUE-1", "draarivpatel-ui__hackpad", "fail"],
	["torque", "PROG-TORQUE-1", "ramazancetinkaya__snake-game", "na"],
	["torque", "PROG-TORQUE-2", "draarivpatel-ui__hackpad", "pass"],
	["torque", "PROG-TORQUE-2", "Durburz__interphase", "fail"],
	["torque", "PROG-TORQUE-3", "draarivpatel-ui__hackpad", "pass"],
	["torque", "PROG-TORQUE-3", "Durburz__interphase", "fail"],
	["torque", "PROG-TORQUE-4", "draarivpatel-ui__hackpad", "pass"],
	// a license file is required: this project's own repository has none, the others have one
	["tty", "PROG-TTY-1", "ThisisShashwat__shipshape", "fail"],
	["tty", "PROG-TTY-1", "Durburz__interphase", "pass"],
	["tty", "PROG-TTY-1", "ramazancetinkaya__snake-game", "pass"],
	// the recordings were gathered with no Playable URL, so there is no host to judge
	["storyboard", "PROG-STORYBOARD-1", "ramazancetinkaya__snake-game", "na"],
	// a game made without an engine: a canvas game and a project with web frameworks have no engine
	["mipmap", "PROG-MIPMAP-1", "ramazancetinkaya__snake-game", "pass"],
	["mipmap", "PROG-MIPMAP-2", "ramazancetinkaya__snake-game", "pass"],
	["mipmap", "PROG-MIPMAP-2", "FIXITPIXEL__Trendify", "pass"],
	// shell scripts only: a TypeScript project and a page of HTML are not
	["bashed", "PROG-BASHED-1", "ThisisShashwat__shipshape", "fail"],
	["bashed", "PROG-BASHED-1", "ramazancetinkaya__snake-game", "fail"],
	// Lua only: none of the recordings is a LÖVE game
	["cupid", "PROG-CUPID-1", "ramazancetinkaya__snake-game", "fail"],
	["cupid", "PROG-CUPID-1", "ThisisShashwat__shipshape", "fail"],
	// Python only: none of the recordings is a Python project
	["folktale", "PROG-FOLKTALE-1", "ramazancetinkaya__snake-game", "fail"],
	["folktale", "PROG-FOLKTALE-1", "ThisisShashwat__shipshape", "fail"],
	// a build journal for a hardware project: neither recorded board has one, and a game is not hardware
	["expedition", "PROG-EXPEDITION-1", "draarivpatel-ui__hackpad", "fail"],
	["expedition", "PROG-EXPEDITION-1", "Durburz__interphase", "fail"],
	["expedition", "PROG-EXPEDITION-1", "ramazancetinkaya__snake-game", "na"],
];

describe("the program packs on recorded repositories", () => {
	it.each(onRecordings)("%s: %s on %s is %s", (pack, rule, slug, status) => {
		expect(statusOf(pack, rule, facts(slug))).toBe(status);
	});

	it("gives every rule of every pack a result, with what a reader needs", () => {
		const pack = programById.get("macondo");
		if (!pack) throw new Error("no pack");
		const report = runProgram(pack, facts("draarivpatel-ui__hackpad"));
		expect(report.name).toBe("Macondo");
		expect(report.results.map((r) => r.ruleId)).toEqual(
			pack.rules.map((rule) => rule.id),
		);
		for (const result of report.results) {
			expect(result.title).not.toBe("");
			expect(result.says).not.toBe("");
			expect(result.evidence.length).toBeGreaterThan(0);
		}
		expect(report.counts.pass + report.counts.warn + report.counts.na).toBe(
			pack.rules.length,
		);
	});

	it("shows the evidence of a failure, with the advice for the maker", () => {
		const pack = programById.get("spud");
		if (!pack) throw new Error("no pack");
		const report = runProgram(pack, facts("FIXITPIXEL__Trendify"));
		const failed = report.results.find((r) => r.ruleId === "PROG-SPUD-2");
		expect(failed?.status).toBe("fail");
		expect(failed?.summary).toContain("react");
		expect(failed?.fix).toContain("Frameworks");
	});
});

// Synthetic variations of a recording: the other side of the rules no recording shows both ways.
describe("synthetic variations of a recorded repository", () => {
	const hackpad = () => facts("draarivpatel-ui__hackpad");

	/** The facts with files added to the tree. */
	function withFiles(on: Facts, ...paths: string[]): Facts {
		if (!on.tree?.ok) throw new Error("no tree");
		const entries = [
			...on.tree.value.entries,
			...paths.map((path) => ({ path, type: "blob" as const, size: 10 })),
		];
		return {
			...on,
			tree: { ...on.tree, value: { ...on.tree.value, entries } },
		};
	}

	function withReadme(on: Facts, markdown: string): Facts {
		if (!on.readme?.ok) throw new Error("no readme");
		const value = {
			...on.readme.value,
			text: markdown,
			summary: summariseReadme(markdown),
		};
		return { ...on, readme: { ...on.readme, value } };
	}

	/** The facts with the languages GitHub names replaced (bytes by language). */
	function withLanguages(on: Facts, bytes: Record<string, number>): Facts {
		if (!on.languages?.ok) throw new Error("no languages");
		return { ...on, languages: { ...on.languages, value: bytes } };
	}

	function withPlayable(on: Facts, playableUrl: string): Facts {
		return {
			...on,
			submission: { ...on.submission, playableUrl },
			playableLink: classifyUrl(playableUrl),
		};
	}

	it("MACONDO-4 passes when gerbers.zip is beside the KiCad project", () => {
		expect(
			statusOf(
				"macondo",
				"PROG-MACONDO-4",
				withFiles(hackpad(), "gerbers.zip"),
			),
		).toBe("pass");
	});

	it("MACONDO-4 does not apply to a hardware project with no KiCad project", () => {
		if (!hackpad().tree?.ok) throw new Error("no tree");
		const noKicad: Facts = {
			...hackpad(),
			tree: {
				...hackpad().tree,
				value: {
					entries: [{ path: "README.md", type: "blob" }],
					truncated: false,
					empty: false,
				},
			} as Facts["tree"],
		};
		expect(statusOf("macondo", "PROG-MACONDO-4", noKicad)).toBe("na");
	});

	it("FABRICATE-2 passes with a .step or .stp file, in any folder and in either case", () => {
		for (const path of ["cad/model.step", "Model.STP"]) {
			expect(
				statusOf("fabricate", "PROG-FABRICATE-2", withFiles(hackpad(), path)),
			).toBe("pass");
		}
	});

	it("FABRICATE-1 takes a bill of materials under another name, as long as it is a .csv with bom in it", () => {
		const interphase = () => facts("Durburz__interphase");
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-1",
				withFiles(interphase(), "docs/My-BOM-v2.csv"),
			),
		).toBe("pass");
		// a bom that is not a .csv is not it, and there is nothing else that could be: the rule fails
		expect(statusOf("fabricate", "PROG-FABRICATE-1", interphase())).toBe(
			"fail",
		);
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-1",
				withFiles(interphase(), "bom.md", "docs/parts.xlsx"),
			),
		).toBe("fail");
	});

	/** The result of one rule of a pack on facts, whole. */
	function resultOf(packId: string, ruleId: string, on: Facts) {
		const pack = programById.get(packId);
		const result = pack
			? runProgram(pack, on).results.find((r) => r.ruleId === ruleId)
			: undefined;
		if (!result) throw new Error(`no rule ${ruleId}`);
		return result;
	}

	it("FABRICATE-1 asks a person, and does not fail, when a .csv with another name may be the bill of materials", () => {
		const asked = resultOf(
			"fabricate",
			"PROG-FABRICATE-1",
			withFiles(facts("Durburz__interphase"), "hardware/parts.csv"),
		);
		expect(asked.status).toBe("review");
		expect(asked.review).toEqual({ kind: "question" });
		// it names the file, says what the page asks for, and keeps the advice
		expect(asked.summary).toContain("hardware/parts.csv");
		expect(asked.asks).toContain("bill of materials");
		expect(asked.fix).toContain("BOM.csv");
		expect(asked.evidence.map((item) => item.value)).toContain(
			"hardware/parts.csv",
		);
	});

	it("TORQUE-3 and FALLEN-4 ask in the same way, at their own levels", () => {
		const parts = withFiles(facts("Durburz__interphase"), "parts.csv");
		expect(resultOf("torque", "PROG-TORQUE-3", parts).status).toBe("review");
		expect(resultOf("fallen", "PROG-FALLEN-4", parts).status).toBe("review");
		expect(
			statusOf("torque", "PROG-TORQUE-3", facts("Durburz__interphase")),
		).toBe("fail");
		expect(
			statusOf("fallen", "PROG-FALLEN-4", facts("Durburz__interphase")),
		).toBe("warn");
	});

	it("FABRICATE-2 and TORQUE-1 ask about a compressed STEP file and a zip named for the CAD model, and fail when there is no such file", () => {
		const interphase = () => facts("Durburz__interphase");
		for (const path of [
			"cad/Assembly.stpz",
			"export/model.p21",
			"CAD.zip",
			"step-files.zip",
			// "cad" as a word of the name: before, between and after other words.
			"cad-files.zip",
			"enclosure_cad.zip",
			"pad cad v2.zip",
		]) {
			for (const [pack, rule] of [
				["fabricate", "PROG-FABRICATE-2"],
				["torque", "PROG-TORQUE-1"],
			]) {
				expect(
					resultOf(
						pack as string,
						rule as string,
						withFiles(interphase(), path),
					).status,
				).toBe("review");
			}
		}
		// a zip of Gerbers is not a STEP file; the rule fails, as it does for a project with no zip
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-2",
				withFiles(interphase(), "production/gerbers.zip"),
			),
		).toBe("fail");
		// nor is a zip of a KiCad project, though "kicad" ends in "cad" (a real EasyEDA and KiCad project's archive)
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-2",
				withFiles(
					interphase(),
					"hardware/easyeda-pro/agentpad_s3_rev2_kicad_archive.zip",
				),
			),
		).toBe("fail");
		expect(statusOf("fabricate", "PROG-FABRICATE-2", interphase())).toBe(
			"fail",
		);
	});

	it("FABRICATE-3 and TORQUE-2 ask about a zip of another name and a Gerber layer that is not copper, and fail with neither", () => {
		const interphase = () => facts("Durburz__interphase");
		for (const path of [
			"release.zip",
			"board/output.zip",
			"out/board.drl",
			"out/board-F_Mask.gts",
		]) {
			for (const [pack, rule] of [
				["fabricate", "PROG-FABRICATE-3"],
				["torque", "PROG-TORQUE-2"],
			]) {
				const asked = resultOf(
					pack as string,
					rule as string,
					withFiles(interphase(), path),
				);
				expect(asked.status).toBe("review");
				expect(asked.summary).toContain(path);
				expect(asked.fix).toContain("gerbers.zip");
			}
		}
		expect(statusOf("fabricate", "PROG-FABRICATE-3", interphase())).toBe(
			"fail",
		);
		expect(statusOf("torque", "PROG-TORQUE-2", interphase())).toBe("fail");
	});

	it("FABRICATE-3 does not take the zip KiCad keeps of the project at every save for the Gerbers", () => {
		// a real project had 24 of them in PCB/Macropad_PCB-backups/ and no Gerbers
		const backups = withFiles(
			facts("Durburz__interphase"),
			"PCB/Macropad_PCB/Macropad_PCB-backups/Macropad_PCB-2026-02-07_210937.zip",
			"Macropad_PCB-backups/Macropad_PCB-2026-03-25_212536.zip",
		);
		expect(statusOf("fabricate", "PROG-FABRICATE-3", backups)).toBe("fail");
	});

	it("FABRICATE-4 asks about a README whose parts list is under Parts or Components, and fails for one with no such heading", () => {
		const interphase = () => facts("Durburz__interphase");
		const parts = withReadme(
			interphase(),
			"# Board\n\n## Parts\n\n| Part | Qty |\n|---|---|\n| XIAO RP2040 | 1 |\n",
		);
		const asked = resultOf("fabricate", "PROG-FABRICATE-4", parts);
		expect(asked.status).toBe("review");
		expect(asked.summary).toContain('"Parts"');
		expect(asked.fix).toContain("BOM");
		const german = withReadme(
			interphase(),
			"# Brett\n\n## Stückliste\n\n| Teil | Anzahl |\n|---|---|\n| XIAO | 1 |\n",
		);
		expect(statusOf("fabricate", "PROG-FABRICATE-4", german)).toBe("review");
		const none = withReadme(
			interphase(),
			"# Board\n\n## Usage\n\nPlug it in.\n",
		);
		expect(statusOf("fabricate", "PROG-FABRICATE-4", none)).toBe("fail");
	});

	it("FABRICATE-4 asks, and does not say it cannot read, for a long README in German with a Stückliste heading, and asks about the rule itself without it", () => {
		// A real project (deffel6/makropad-4x4) was told "the README does not look like it is in English"
		// and asked to be read by hand, with its Stückliste heading in view: this README is synthetic.
		const prose =
			"Dieses Makropad hat sechzehn Tasten und wird über USB mit dem Computer verbunden. ".repeat(
				12,
			);
		const german = withReadme(
			facts("Durburz__interphase"),
			`# Makropad\n\n${prose}\n\n## Stückliste\n\n| Teil | Anzahl |\n|---|---|\n| XIAO | 1 |\n`,
		);
		const asked = resultOf("fabricate", "PROG-FABRICATE-4", german);
		expect(asked.status).toBe("review");
		expect(asked.review).toEqual({ kind: "question" });
		expect(asked.asks).toContain("list of parts");
		expect(asked.summary).toContain("Stückliste");
		// without that heading the README still cannot be judged by English words: the rule's own
		// question is asked, so a reviewer who reads German can answer it (it was a dead end before)
		const without = withReadme(
			facts("Durburz__interphase"),
			`# Makropad\n\n${prose}\n\n## Aufbau\n\nLöten.\n`,
		);
		const rule = resultOf("fabricate", "PROG-FABRICATE-4", without);
		expect(rule.status).toBe("review");
		expect(rule.review).toEqual({ kind: "question" });
		expect(rule.asks).toBe(
			'Reading the README yourself, does the project meet this rule: "The README has a bill of materials"?',
		);
		expect(rule.summary).toContain("does not look like it is in English");
		expect(rule.fix).toContain("BOM");
	});

	it("FALLEN-2 asks about a README that mentions Onshape, and warns without", () => {
		const interphase = () => facts("Durburz__interphase");
		const linked = withReadme(
			interphase(),
			"# Board\n\nThe CAD is on Onshape: https://cad.onshape.com/documents/1\n",
		);
		expect(statusOf("fallen", "PROG-FALLEN-2", linked)).toBe("review");
		expect(
			statusOf(
				"fallen",
				"PROG-FALLEN-2",
				withReadme(interphase(), "# Board\n\nA pad.\n"),
			),
		).toBe("warn");
	});

	it("FABRICATE-3 passes with a gerbers.zip and with the Gerber files themselves, and does not apply without a KiCad project", () => {
		const interphase = () => facts("Durburz__interphase");
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-3",
				withFiles(interphase(), "gerbers.zip"),
			),
		).toBe("pass");
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-3",
				withFiles(interphase(), "out/board-F_Cu.gtl"),
			),
		).toBe("pass");
		// a real Hackpad project zips them as production/GERBER_krunchpad-v1.1.zip
		// another keeps them as production/smorespad.zip, a third as Production/gerbers.zip
		for (const path of [
			"production/GERBER_krunchpad-v1.1.zip",
			"krunchpad-gerbers.zip",
			"production/smorespad.zip",
			"Fabrication/board.zip",
			"hardware/jlcpcb/board-v2.zip",
		]) {
			expect(
				statusOf(
					"fabricate",
					"PROG-FABRICATE-3",
					withFiles(interphase(), path),
				),
			).toBe("pass");
		}
		// a zip that is named for nothing may still hold them: a person is asked (next test), not told it fails
		expect(
			statusOf(
				"fabricate",
				"PROG-FABRICATE-3",
				withFiles(interphase(), "release.zip"),
			),
		).toBe("review");
	});

	// Torque's page asks for Gerbers "if you made a PCB", and a board drawn in EasyEDA, Eagle or Altium is one:
	// of 38 saved repositories with a PCB project, 20 had no KiCad project and were told "not applicable".
	describe("the Gerber rules of Torque, Fabricate and Fallen ask a board of any editor", () => {
		/** The recorded macropad's facts with the file list replaced: only the paths given, and its hardware type kept. */
		function withTree(on: Facts, ...paths: string[]): Facts {
			if (!on.tree?.ok) throw new Error("no tree");
			const entries = paths.map((path) => ({
				path,
				type: "blob" as const,
				size: 10,
			}));
			return {
				...on,
				tree: { ...on.tree, value: { ...on.tree.value, entries } },
			};
		}

		const rules: [string, string, Status][] = [
			["torque", "PROG-TORQUE-2", "fail"],
			["fabricate", "PROG-FABRICATE-3", "fail"],
			["fallen", "PROG-FALLEN-3", "warn"],
		];
		const boards = [
			["an EasyEDA project", "pcb/Board.eprj2"],
			["an EasyEDA Pro 3 project", "Board.eprj3"],
			["an EasyEDA board file", "pcb/PCB1.epcb2"],
			["an EasyEDA document export", "exports/pcb_Board_2026-12-01.json"],
			["an Eagle board", "board.brd"],
			["an Altium board", "Board.PcbDoc"],
			["a KiCad board", "board.kicad_pcb"],
		];

		it.each(
			boards.flatMap(([board, path]) =>
				rules.map(([pack, rule, missing]) => [
					board,
					pack,
					rule,
					path,
					missing,
				]),
			),
		)(
			"%s with no Gerbers: %s %s is not met",
			(_, pack, rule, path, missing) => {
				expect(
					statusOf(
						pack as string,
						rule as string,
						withTree(hackpad(), "README.md", path as string),
					),
				).toBe(missing);
			},
		);

		it.each(rules)(
			"%s %s passes for a board with its Gerbers",
			(pack, rule) => {
				expect(
					statusOf(
						pack,
						rule,
						withTree(hackpad(), "pcb/Board.eprj2", "pcb/Gerber_Board.zip"),
					),
				).toBe("pass");
			},
		);

		it.each(rules)("%s %s does not apply with no PCB project", (pack, rule) => {
			expect(
				statusOf(pack, rule, withTree(hackpad(), "README.md", "cad/case.step")),
			).toBe("na");
		});

		it("a Qt project file is no PCB project, and a JSON file named for a board with no day is not an export", () => {
			expect(
				statusOf(
					"torque",
					"PROG-TORQUE-2",
					withTree(hackpad(), "app.pro", "pcb_plan.json"),
				),
			).toBe("na");
		});

		it("says what the rule is for when it does not apply", () => {
			const pack = programById.get("torque");
			if (!pack) throw new Error("no pack");
			const result = runProgram(
				pack,
				withTree(hackpad(), "README.md"),
			).results.find((r) => r.ruleId === "PROG-TORQUE-2");
			expect(result?.summary).toContain(
				"a PCB project (KiCad, EasyEDA, Eagle or Altium)",
			);
		});
	});

	it("FABRICATE-4 passes for a README with a BOM heading, and FABRICATE-5 fails for a README with no picture", () => {
		const bom = withReadme(
			facts("Durburz__interphase"),
			"# Board\n\n## BOM\n\n| Part | Qty |\n|---|---|\n| XIAO RP2040 | 1 |\n",
		);
		expect(statusOf("fabricate", "PROG-FABRICATE-4", bom)).toBe("pass");
		expect(statusOf("fabricate", "PROG-FABRICATE-5", bom)).toBe("fail");
	});

	it("FALLEN-1 and FALLEN-2 pass with a STEP file and with the source file of a Fusion 360 or FreeCAD assembly", () => {
		expect(
			statusOf(
				"fallen",
				"PROG-FALLEN-1",
				withFiles(hackpad(), "cad/part.step"),
			),
		).toBe("pass");
		for (const path of ["cad/Assembly.F3D", "cad/case.FCStd"]) {
			expect(
				statusOf("fallen", "PROG-FALLEN-2", withFiles(hackpad(), path)),
			).toBe("pass");
		}
	});

	it("TORQUE-1 and TORQUE-3 pass once the .STEP file and the CSV bill of materials are added to a KiCad project", () => {
		const added = withFiles(
			facts("Durburz__interphase"),
			"cad/assembly.step",
			"BOM.csv",
		);
		expect(statusOf("torque", "PROG-TORQUE-1", added)).toBe("pass");
		expect(statusOf("torque", "PROG-TORQUE-3", added)).toBe("pass");
	});

	it("TORQUE-4 is a recommendation: a README with no picture warns, and does not fail", () => {
		const bare = withReadme(hackpad(), "# Pad\n\nA macropad.\n");
		expect(statusOf("torque", "PROG-TORQUE-4", bare)).toBe("warn");
	});

	it("HORIZONS-1 passes for a README that names the program", () => {
		const facts = withReadme(hackpad(), "# Pad\n\nMade for Horizons.\n");
		expect(statusOf("horizons", "PROG-HORIZONS-1", facts)).toBe("pass");
	});

	it("HORIZONS-2 passes for a README with a Steps to Reproduce section", () => {
		const facts = withReadme(
			hackpad(),
			"# Pad\n\n## Steps to Reproduce\n\n1. Order the parts.\n",
		);
		expect(statusOf("horizons", "PROG-HORIZONS-2", facts)).toBe("pass");
	});

	it("HORIZONS-3 asks an Android project for its minSdk, and not an iOS one", () => {
		const android = withFiles(hackpad(), "app/build.gradle.kts");
		const types = (on: Facts): Facts => ({
			...on,
			types: { ...on.types, chosen: ["mobile-app"] },
		});
		const without = withReadme(types(android), "# App\n\nAn app.\n");
		const withSdk = withReadme(
			types(android),
			"# App\n\nWorks from minSdk 26.\n",
		);
		const ios = withReadme(
			types(withFiles(hackpad(), "App.xcodeproj/project.pbxproj")),
			"# App\n\nAn app.\n",
		);
		expect(statusOf("horizons", "PROG-HORIZONS-3", without)).toBe("warn");
		expect(statusOf("horizons", "PROG-HORIZONS-3", withSdk)).toBe("pass");
		expect(statusOf("horizons", "PROG-HORIZONS-3", ios)).toBe("na");
	});

	it("HORIZONS-4 passes for a model with two renders in the README", () => {
		const facts = withReadme(
			hackpad(),
			"# Pad\n\n![front](front.png)\n\n![back](back.png)\n",
		);
		expect(statusOf("horizons", "PROG-HORIZONS-4", facts)).toBe("pass");
	});

	it("HACKCRAFT-1 reads the host of the Playable URL", () => {
		const onModrinth = withPlayable(
			hackpad(),
			"https://modrinth.com/mod/some-mod",
		);
		const elsewhere = withPlayable(hackpad(), "https://example.org/some-mod");
		expect(statusOf("hackcraft", "PROG-HACKCRAFT-1", onModrinth)).toBe("pass");
		expect(statusOf("hackcraft", "PROG-HACKCRAFT-1", elsewhere)).toBe("fail");
	});

	it("TWISTED-1 rules out Render, Railway and Streamlit for a web app, and passes another host", () => {
		const app = facts("ThisisShashwat__shipshape");
		const on = (url: string) =>
			statusOf("twisted", "PROG-TWISTED-1", withPlayable(app, url));
		expect(on("https://my-app.onrender.com/")).toBe("fail");
		expect(on("https://my-app.up.railway.app/")).toBe("fail");
		expect(on("https://my-app.streamlit.app/")).toBe("fail");
		expect(on("https://my-app.vercel.app/")).toBe("pass");
		expect(on("https://o.github.io/my-app/")).toBe("pass");
	});

	it("HACKCRAFT-2 fails a repository that holds an MCreator workspace", () => {
		const mcreator = withFiles(hackpad(), "mymod.mcreator");
		expect(statusOf("hackcraft", "PROG-HACKCRAFT-2", mcreator)).toBe("fail");
	});

	it("BOBA-1 passes a repository that is HTML and CSS, and fails one with another language over a twentieth", () => {
		const page = withLanguages(facts("ramazancetinkaya__snake-game"), {
			HTML: 9000,
			CSS: 4000,
		});
		const withPython = withLanguages(page, {
			HTML: 9000,
			CSS: 4000,
			Python: 800,
		});
		const tinyPython = withLanguages(page, {
			HTML: 9000,
			CSS: 4000,
			Python: 100,
		});
		expect(statusOf("boba", "PROG-BOBA-1", page)).toBe("pass");
		expect(statusOf("boba", "PROG-BOBA-1", withPython)).toBe("fail");
		expect(statusOf("boba", "PROG-BOBA-1", tinyPython)).toBe("pass");
	});

	it("BOBA-2 fails a repository that has a script file of any kind the page names", () => {
		const plain = facts("Durburz__interphase");
		for (const path of ["app.js", "src/main.ts", "lib/x.mjs", "ui/App.jsx"]) {
			expect(statusOf("boba", "PROG-BOBA-2", withFiles(plain, path))).toBe(
				"fail",
			);
		}
		expect(statusOf("boba", "PROG-BOBA-2", withFiles(plain, "style.css"))).toBe(
			"pass",
		);
	});

	it("BOBA-3 and BOBA-4 pass once a stylesheet and a picture are added to a repository without them", () => {
		const noStyle = facts("Durburz__interphase");
		const noPicture = facts("ramazancetinkaya__snake-game");
		expect(statusOf("boba", "PROG-BOBA-3", noStyle)).toBe("warn");
		expect(
			statusOf("boba", "PROG-BOBA-3", withFiles(noStyle, "css/site.css")),
		).toBe("pass");
		expect(statusOf("boba", "PROG-BOBA-4", noPicture)).toBe("warn");
		expect(
			statusOf("boba", "PROG-BOBA-4", withFiles(noPicture, "img/me.webp")),
		).toBe("pass");
	});

	it("BOBA-5 reads the host of the Playable URL: GitHub Pages passes, another host warns", () => {
		const app = facts("ramazancetinkaya__snake-game");
		const on = (url: string) =>
			statusOf("boba", "PROG-BOBA-5", withPlayable(app, url));
		expect(on("https://someone.github.io/my-site/")).toBe("pass");
		expect(on("https://my-site.vercel.app/")).toBe("warn");
		expect(on("https://my-site.example.org/")).toBe("warn");
	});

	it("SWIRL-6 passes an icon file under another name than favicon, as a real Swirl site has (imgs/icon.png)", () => {
		const page = facts("ramazancetinkaya__snake-game");
		expect(statusOf("swirl", "PROG-SWIRL-6", page)).toBe("warn");
		expect(
			statusOf("swirl", "PROG-SWIRL-6", withFiles(page, "imgs/icon.png")),
		).toBe("pass");
	});

	it("SWIRL-3 fails a project that declares a server or a database package, in package.json or requirements.txt", () => {
		const page = facts("ramazancetinkaya__snake-game");
		const declaring = (file: string, text: string): Facts => {
			if (!page.files?.ok) throw new Error("no files");
			const files = {
				...page.files,
				value: {
					...page.files.value,
					[file]: { ok: true as const, text, truncated: false },
				},
			};
			return { ...page, files };
		};
		const status = (on: Facts) => statusOf("swirl", "PROG-SWIRL-3", on);
		expect(
			status(
				declaring(
					"package.json",
					JSON.stringify({ dependencies: { express: "^4.19.0" } }),
				),
			),
		).toBe("fail");
		expect(status(declaring("requirements.txt", "flask==3.0.0\n"))).toBe(
			"fail",
		);
		expect(
			status(
				declaring(
					"package.json",
					JSON.stringify({ devDependencies: { prettier: "^3.0.0" } }),
				),
			),
		).toBe("pass");
	});

	it("FLAVORLESS-1 fails a stylesheet of any kind the page rules out", () => {
		const plain = facts("Durburz__interphase");
		for (const path of ["site.css", "src/app.scss", "a/b.sass", "x.less"]) {
			expect(
				statusOf("flavorless", "PROG-FLAVORLESS-1", withFiles(plain, path)),
			).toBe("fail");
		}
		expect(
			statusOf("flavorless", "PROG-FLAVORLESS-1", withFiles(plain, "app.js")),
		).toBe("pass");
	});

	it("FLAVORLESS-2 passes HTML and JavaScript, and fails CSS or another language over a fiftieth", () => {
		const page = facts("ramazancetinkaya__snake-game");
		const status = (bytes: Record<string, number>) =>
			statusOf("flavorless", "PROG-FLAVORLESS-2", withLanguages(page, bytes));
		expect(status({ HTML: 6000, JavaScript: 4000 })).toBe("pass");
		expect(status({ HTML: 6000, JavaScript: 4000, CSS: 100 })).toBe("pass");
		expect(status({ HTML: 6000, JavaScript: 4000, CSS: 1000 })).toBe("fail");
		expect(status({ HTML: 6000, JavaScript: 4000, Python: 1000 })).toBe("fail");
	});

	it("POLYGON-1 passes when three is a declared package", () => {
		const on = hackpad();
		if (!on.files?.ok) throw new Error("no files");
		const files = {
			...on.files,
			value: {
				...on.files.value,
				"package.json": {
					ok: true as const,
					text: JSON.stringify({ dependencies: { three: "^0.170.0" } }),
					truncated: false,
				},
			},
		};
		expect(statusOf("polygon", "PROG-POLYGON-1", { ...on, files })).toBe(
			"pass",
		);
	});

	it("TTY-1 passes with a license file at the top under the names GitHub knows, and fails for code or a copy in a folder", () => {
		const shipshape = facts("ThisisShashwat__shipshape");
		const status = (...paths: string[]) =>
			statusOf("tty", "PROG-TTY-1", withFiles(shipshape, ...paths));
		for (const path of [
			"LICENSE",
			"LICENSE.md",
			"LICENSE.txt",
			"LICENSE-MIT",
			"COPYING",
			"UNLICENSE",
			"licence.md",
		]) {
			expect(status(path), path).toBe("pass");
		}
		for (const path of ["docs/LICENSE", "notes/COPYING", "src/licence.ts"]) {
			expect(status(path), path).toBe("fail");
		}
		expect(statusOf("tty", "PROG-TTY-1", shipshape)).toBe("fail");
	});

	it("STORYBOARD-1 passes an itch.io page, whatever the creator's subdomain, and warns for a game anywhere else", () => {
		const game = facts("ramazancetinkaya__snake-game");
		const status = (playable: string) =>
			statusOf("storyboard", "PROG-STORYBOARD-1", withPlayable(game, playable));
		expect(status("https://someone.itch.io/my-visual-novel")).toBe("pass");
		expect(status("https://itch.io/games/html5")).toBe("pass");
		expect(status("https://someone.github.io/my-visual-novel/")).toBe("warn");
		expect(status("https://notitch.io/vn")).toBe("warn");
		expect(status("")).toBe("na");
	});

	it("BASHED-1 passes the shells the page names, whatever the case, and fails another language over a tenth", () => {
		const page = facts("ramazancetinkaya__snake-game");
		const status = (bytes: Record<string, number>) =>
			statusOf("bashed", "PROG-BASHED-1", withLanguages(page, bytes));
		expect(status({ Shell: 9000 })).toBe("pass");
		expect(status({ Shell: 6000, PowerShell: 3000, Nushell: 500 })).toBe(
			"pass",
		);
		expect(status({ shell: 5000, fish: 4000 })).toBe("pass");
		// a Makefile or a test script in another language under a tenth stays under the share
		expect(status({ Shell: 9500, Makefile: 500 })).toBe("pass");
		expect(status({ Shell: 8000, Python: 2000 })).toBe("fail");
		expect(status({ Shell: 5000, Batchfile: 5000 })).toBe("fail");
	});

	it("CUPID-1 passes a game of Lua with a little else, and fails one with another language over a tenth", () => {
		const page = facts("ramazancetinkaya__snake-game");
		const status = (bytes: Record<string, number>) =>
			statusOf("cupid", "PROG-CUPID-1", withLanguages(page, bytes));
		expect(status({ Lua: 9000 })).toBe("pass");
		expect(status({ lua: 9500, GLSL: 500 })).toBe("pass");
		expect(status({ Lua: 7000, JavaScript: 3000 })).toBe("fail");
	});

	it("FOLKTALE-1 passes a game of Python with a little else, and fails one with another language over a tenth", () => {
		const page = facts("ramazancetinkaya__snake-game");
		const status = (bytes: Record<string, number>) =>
			statusOf("folktale", "PROG-FOLKTALE-1", withLanguages(page, bytes));
		expect(status({ Python: 9000 })).toBe("pass");
		expect(status({ python: 9500, Shell: 500 })).toBe("pass");
		expect(status({ Python: 7000, JavaScript: 3000 })).toBe("fail");
		// a notebook is not a script: the page's guide has a person write a program in a file
		expect(status({ "Jupyter Notebook": 9000 })).toBe("fail");
	});

	it("EXPEDITION-1 passes a JOURNAL.md in any folder and in either case, and fails a journal under another name", () => {
		const status = (...paths: string[]) =>
			statusOf(
				"expedition",
				"PROG-EXPEDITION-1",
				withFiles(hackpad(), ...paths),
			);
		for (const path of ["JOURNAL.md", "journal.md", "docs/Journal.md"]) {
			expect(status(path), path).toBe("pass");
		}
		for (const path of [
			"JOURNAL.txt",
			"journal",
			"JOURNAL.md.bak",
			"devlog.md",
		]) {
			expect(status(path), path).toBe("fail");
		}
	});

	it("MIPMAP-1 fails the project file of a game engine, wherever it sits, and passes a project of plain code", () => {
		const game = facts("ramazancetinkaya__snake-game");
		const status = (...paths: string[]) =>
			statusOf("mipmap", "PROG-MIPMAP-1", withFiles(game, ...paths));
		for (const path of [
			"project.godot",
			"game/project.godot",
			"MyGame.uproject",
			"MyGame.yyp",
			"client/ProjectSettings/ProjectVersion.txt",
			"game.project",
			"Game.c3p",
		]) {
			expect(status(path), path).toBe("fail");
		}
		// a folder, a script and a settings file that only look like an engine's are not its project file
		for (const path of [
			"main.gd",
			"ProjectSettings/other.txt",
			"project.json",
		]) {
			expect(status(path), path).toBe("pass");
		}
		expect(status()).toBe("pass");
	});

	it("MIPMAP-2 fails a package that is a game engine and passes Pygame, a canvas library and a plain page", () => {
		const game = facts("ramazancetinkaya__snake-game");
		const declaring = (file: string, text: string): Facts => {
			if (!game.files?.ok) throw new Error("no files");
			const files = {
				...game.files,
				value: {
					...game.files.value,
					[file]: { ok: true as const, text, truncated: false },
				},
			};
			return { ...game, files };
		};
		const status = (on: Facts) => statusOf("mipmap", "PROG-MIPMAP-2", on);
		const npm = (name: string) =>
			declaring(
				"package.json",
				JSON.stringify({ dependencies: { [name]: "1" } }),
			);
		for (const name of [
			"phaser",
			"@babylonjs/core",
			"playcanvas",
			"excalibur",
		]) {
			expect(status(npm(name)), name).toBe("fail");
		}
		for (const name of ["three", "pixi.js", "p5", "vite"]) {
			expect(status(npm(name)), name).toBe("pass");
		}
		expect(status(declaring("requirements.txt", "ursina==7.0\n"))).toBe("fail");
		expect(status(declaring("requirements.txt", "pyxel>=2\n"))).toBe("fail");
		expect(status(declaring("requirements.txt", "pygame==2.6.0\n"))).toBe(
			"pass",
		);
	});
});

// The rules that read what the HTML pages hold (a style element, a script) are decided on the pages
// a check reads when the program is chosen, so these repositories are gathered with the pack. The
// pages are recorded ones: `index.html` of three of the repositories, the raw file of each.
describe("the page rules, on recorded pages", () => {
	const gatheredWith = new Map<string, Facts>();
	const pagePacks = ["flavorless", "boba", "swirl"];
	const pageSlugs = [
		"draarivpatel-ui__hackpad",
		"ramazancetinkaya__snake-game",
		"ThisisShashwat__shipshape",
		"Durburz__interphase",
	];

	beforeAll(async () => {
		for (const packId of pagePacks) {
			const program = programById.get(packId);
			if (!program) throw new Error(`no pack ${packId}`);
			for (const slug of pageSlugs) {
				const transport = await loadFixtures([fixtureFolder(slug)]);
				const [owner, repo] = slug.split("__");
				gatheredWith.set(
					`${packId}/${slug}`,
					await gather(
						{ codeUrl: `https://github.com/${owner}/${repo}`, playableUrl: "" },
						transport,
						{ now: () => new Date("2026-12-12T12:00:00Z"), program },
					),
				);
			}
		}
	});

	const factsOf = (packId: string, slug: string): Facts => {
		const found = gatheredWith.get(`${packId}/${slug}`);
		if (!found) throw new Error(`${packId}/${slug} was not gathered`);
		return found;
	};

	// [pack, rule, recorded repository, expected status]
	const onPages: [string, string, string, Status][] = [
		// the macropad has no .css file, so the file rule passes, and its page holds a style element and
		// ten style attributes: the page rule is the one that sees it
		["flavorless", "PROG-FLAVORLESS-1", "draarivpatel-ui__hackpad", "pass"],
		["flavorless", "PROG-FLAVORLESS-3", "draarivpatel-ui__hackpad", "fail"],
		// the snake game's page has style attributes and two links to stylesheets
		["flavorless", "PROG-FLAVORLESS-3", "ramazancetinkaya__snake-game", "fail"],
		// a 447-byte page that only loads a script holds no CSS
		["flavorless", "PROG-FLAVORLESS-3", "ThisisShashwat__shipshape", "pass"],
		// a KiCad project has no HTML page: the rule says so and passes
		["flavorless", "PROG-FLAVORLESS-3", "Durburz__interphase", "pass"],
		["boba", "PROG-BOBA-6", "draarivpatel-ui__hackpad", "fail"],
		["boba", "PROG-BOBA-6", "ramazancetinkaya__snake-game", "fail"],
		["boba", "PROG-BOBA-6", "ThisisShashwat__shipshape", "fail"],
		["boba", "PROG-BOBA-6", "Durburz__interphase", "pass"],
		// the macropad has no .css file and keeps its styles in the page: the CSS rule of Boba Drops and
		// of Swirl counts a style element and style attributes, so it passes; the snake game keeps a
		// stylesheet; a KiCad project has no page and no stylesheet, and only warns
		["boba", "PROG-BOBA-3", "draarivpatel-ui__hackpad", "pass"],
		["swirl", "PROG-SWIRL-4", "draarivpatel-ui__hackpad", "pass"],
		["swirl", "PROG-SWIRL-4", "ramazancetinkaya__snake-game", "pass"],
		["swirl", "PROG-SWIRL-4", "Durburz__interphase", "warn"],
		// none of the recorded pages links an icon, and the macropad has no icon file
		["swirl", "PROG-SWIRL-6", "draarivpatel-ui__hackpad", "warn"],
		["swirl", "PROG-SWIRL-6", "ramazancetinkaya__snake-game", "warn"],
	];

	it.each(onPages)("%s %s on %s is %s", (packId, ruleId, slug, expected) => {
		expect(statusOf(packId, ruleId, factsOf(packId, slug))).toBe(expected);
	});

	it("reads the pages only for a program that has a rule about them", () => {
		expect(facts("draarivpatel-ui__hackpad").pages).toBeUndefined();
		expect(factsOf("flavorless", "draarivpatel-ui__hackpad").pages?.ok).toBe(
			true,
		);
		expect(factsOf("boba", "draarivpatel-ui__hackpad").pages?.ok).toBe(true);
		expect(factsOf("swirl", "draarivpatel-ui__hackpad").pages?.ok).toBe(true);
	});

	it("names the page and what it holds in the evidence", () => {
		const pack = programById.get("flavorless");
		if (!pack) throw new Error("no pack");
		const result = runProgram(
			pack,
			factsOf("flavorless", "draarivpatel-ui__hackpad"),
		).results.find((r) => r.ruleId === "PROG-FLAVORLESS-3");
		expect(result?.summary).toBe(
			"index.html holds CSS, which the program does not allow.",
		);
		expect(result?.evidence).toContainEqual(
			expect.objectContaining({
				label: "CSS found",
				value: "index.html: 1 style element, 10 style attributes",
			}),
		);
	});

	/** Synthetic variation: the recorded repository with the text of its page replaced. */
	function withPageText(on: Facts, text: string): Facts {
		if (!on.pages?.ok) throw new Error("no pages");
		return {
			...on,
			pages: {
				...on.pages,
				value: { "index.html": { ok: true as const, text, truncated: false } },
			},
		};
	}

	it("synthetic: FLAVORLESS-3 passes a page with plain HTML and a script, and BOBA-6 passes one with styles and no script", () => {
		const hackpad = (packId: string) =>
			factsOf(packId, "draarivpatel-ui__hackpad");
		expect(
			statusOf(
				"flavorless",
				"PROG-FLAVORLESS-3",
				withPageText(
					hackpad("flavorless"),
					"<h1>Hi</h1><script>alert(1)</script>",
				),
			),
		).toBe("pass");
		expect(
			statusOf(
				"boba",
				"PROG-BOBA-6",
				withPageText(
					hackpad("boba"),
					'<style>a{}</style><p style="x:y">Hi</p>',
				),
			),
		).toBe("pass");
	});

	it.each([
		["boba", "PROG-BOBA-3"],
		["swirl", "PROG-SWIRL-4"],
	])(
		"synthetic: %s %s passes a style tag in a page, and warns for a page with a link to a stylesheet and nothing else",
		(packId, ruleId) => {
			const hackpad = factsOf(packId, "draarivpatel-ui__hackpad");
			const text = (html: string) => withPageText(hackpad, html);
			expect(statusOf(packId, ruleId, text("<style>a{}</style><p>a</p>"))).toBe(
				"pass",
			);
			expect(
				statusOf(
					packId,
					ruleId,
					text('<link rel="stylesheet" href="https://cdn.example/x.css">'),
				),
			).toBe("warn");
		},
	);

	it("synthetic: SWIRL-6 passes a page that links an emoji icon as a data: address, and warns for one that links none", () => {
		const hackpad = factsOf("swirl", "draarivpatel-ui__hackpad");
		const emoji =
			'<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22><text>🔥</text></svg>">';
		expect(
			statusOf("swirl", "PROG-SWIRL-6", withPageText(hackpad, emoji)),
		).toBe("pass");
		expect(
			statusOf(
				"swirl",
				"PROG-SWIRL-6",
				withPageText(hackpad, "<title>Hi</title>"),
			),
		).toBe("warn");
	});

	it("synthetic: a check that did not read the pages (the program was chosen after it) is a warning, not a pass", () => {
		const unread = facts("draarivpatel-ui__hackpad");
		expect(statusOf("flavorless", "PROG-FLAVORLESS-3", unread)).toBe("warn");
		expect(statusOf("boba", "PROG-BOBA-6", unread)).toBe("warn");
		expect(statusOf("boba", "PROG-BOBA-3", unread)).toBe("warn");
		expect(statusOf("swirl", "PROG-SWIRL-4", unread)).toBe("warn");
		expect(statusOf("swirl", "PROG-SWIRL-6", unread)).toBe("warn");
	});

	it("synthetic: a repository with a .css file passes the CSS rule even when the pages were not read", () => {
		const unread = facts("ramazancetinkaya__snake-game");
		expect(statusOf("swirl", "PROG-SWIRL-4", unread)).toBe("pass");
		expect(statusOf("boba", "PROG-BOBA-3", unread)).toBe("pass");
	});
});
