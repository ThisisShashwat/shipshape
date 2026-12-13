// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { ProjectType } from "../../model/project-type.ts";
import type { Standing } from "../../model/standing.ts";
import { pageOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf } from "../test-facts.ts";
import { gamePlatformChecks } from "./games-platform.ts";
import { noReleases, release } from "./test-releases.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
	types: ProjectType[] = ["game-platform"],
): Outcome => runCheck(gamePlatformChecks, id, playableUrl, types, more);

const labels = (id: string) => ruleById.get(id)?.question?.evidence ?? [];

const value = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

function asked(id: string, outcome: Outcome) {
	expect(outcome.kind, JSON.stringify(outcome)).toBe("needsPerson");
	if (outcome.kind !== "needsPerson") throw new Error("expected a question");
	expect(outcome.evidence.map((item) => item.label)).toEqual(labels(id));
	return outcome;
}

const sprig = "https://sprig.hackclub.com/gallery/some-game";
const releasesPage = "https://github.com/o/r/releases";
const youtube = "https://www.youtube.com/watch?v=abc123";

describe("GAME-EMU-LINK", () => {
	const emu = (url: string, more: Partial<Facts> = {}) =>
		run("GAME-EMU-LINK", url, more);

	it("asks whether the game is loaded when the link is on an online emulator", () => {
		const outcome = asked("GAME-EMU-LINK", emu(sprig));
		expect(value(outcome, "Emulator host matched")).toBe(
			"Sprig (sprig.hackclub.com)",
		);
		expect(outcome.evidence[0]?.url).toBe(sprig);
	});

	it("asks when a release has the build and the README links an emulator", () => {
		const outcome = asked(
			"GAME-EMU-LINK",
			emu(releasesPage, {
				...release(["game.gba"]),
				readme: readmeOf("# G\n\nRun it in the mGBA emulator.\n"),
			}),
		);
		expect(value(outcome, "Emulator host matched")).toContain("emulator");
		expect(value(outcome, "Release files")).toContain("game.gba");
	});

	it("counts a link to an online emulator in the README as naming one", () => {
		const outcome = asked(
			"GAME-EMU-LINK",
			emu(releasesPage, {
				...release(["game.uf2"]),
				readme: readmeOf(
					"# G\n\nPlay at [Sprig](https://sprig.hackclub.com/editor).\n",
				),
			}),
		);
		expect(value(outcome, "Emulator host matched")).toContain("Sprig");
	});

	it("is not met for a release with no build file, or no emulator in the README", () => {
		expect(
			emu(releasesPage, {
				...release(["notes.txt"]),
				readme: readmeOf("# G\n\nSee the emulator.\n"),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("build file"),
		});
		expect(
			emu(releasesPage, {
				...release(["game.gb"]),
				readme: readmeOf("# G\n\nA game.\n"),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("emulator link and the steps"),
		});
		expect(
			emu(releasesPage, { ...noReleases, readme: readmeOf("# G\n") }).kind,
		).toBe("notMet");
	});

	it("steps aside with no link, and needs a person when the releases could not be read", () => {
		expect(emu("").kind).toBe("notApplicable");
		expect(
			emu(releasesPage, { releases: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
	});
});

describe("GAME-NO-EMU-VIDEO", () => {
	const video = (
		url: string,
		more: Partial<Facts> = {},
		types?: ProjectType[],
	) => run("GAME-NO-EMU-VIDEO", url, more, types);

	it("asks whether the video shows the real hardware, with the host check", () => {
		const outcome = asked(
			"GAME-NO-EMU-VIDEO",
			video(youtube, { readme: readmeOf("# G\n") }),
		);
		expect(value(outcome, "The video link and the host check")).toContain(
			"a host the guidelines name",
		);
		expect(outcome.evidence[0]?.url).toBe(youtube);
	});

	it("finds the video in the README or the description", () => {
		asked(
			"GAME-NO-EMU-VIDEO",
			video("https://github.com/o/r", {
				readme: readmeOf("# G\n\nSee [the demo](https://vimeo.com/123456).\n"),
			}),
		);
		const fromDescription = runCheck(
			gamePlatformChecks,
			"GAME-NO-EMU-VIDEO",
			"https://github.com/o/r",
			["low-level"],
			{
				readme: readmeOf("# G\n"),
				submission: {
					codeUrl: "https://github.com/o/r",
					playableUrl: "https://github.com/o/r",
					description: "A badge. Demo video: https://youtu.be/abc123",
				},
			},
		);
		expect(fromDescription.kind).toBe("needsPerson");
	});

	it("counts the other videos found", () => {
		const outcome = video(youtube, {
			readme: readmeOf("# G\n\n[demo video](https://vimeo.com/123456)\n"),
		});
		expect(value(outcome, "The video link and the host check")).toContain(
			"and 1 more video link",
		);
	});

	it("steps aside when the Playable URL opens an online emulator", () => {
		expect(video(sprig, { readme: readmeOf("# G\n") })).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("online emulator"),
		});
	});

	it("steps aside when the README names an emulator and there is no video, and fails when it does not", () => {
		expect(
			video("https://github.com/o/r", {
				readme: readmeOf("# G\n\nRuns in the mGBA emulator.\n"),
			}).kind,
		).toBe("notApplicable");
		const outcome = video("https://github.com/o/r", {
			readme: readmeOf("# G\n\nA game.\n"),
		});
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"record the project running on the real device",
			),
		});
		expect(value(outcome, "The video link and the host check")).toBe(
			"none found",
		);
	});

	it("says the README is missing, when it is, with no video found", () => {
		const outcome = video("https://github.com/o/r", {
			readme: failed({ reason: "not-found" }),
		});
		expect(value(outcome, "The video link and the host check")).toContain(
			"no README",
		);
	});
});

describe("GAME-ROBLOX", () => {
	const roblox = (url: string, more: Partial<Facts> = {}) =>
		run("GAME-ROBLOX", url, more, ["game-roblox"]);
	const game = "https://www.roblox.com/games/1818/Classic-Crossroads";

	it("asks whether the game is published when the Playable URL is a Roblox game", () => {
		const outcome = asked(
			"GAME-ROBLOX",
			roblox(game, {
				readme: readmeOf("# G\n\n[Demo video](https://youtu.be/abc123)\n"),
				page: failed({ reason: "browser-cors" }),
			}),
		);
		expect(value(outcome, "The Roblox link")).toBe(game);
		expect(value(outcome, "The video link")).toContain("youtu.be");
		expect(value(outcome, "What the page holds")).toContain(
			"built with scripts",
		);
	});

	it("says no video was found, when none was, and still asks", () => {
		const outcome = asked(
			"GAME-ROBLOX",
			roblox(game, {
				readme: readmeOf("# G\n"),
				page: failed({ reason: "browser-cors" }),
			}),
		);
		expect(value(outcome, "The video link")).toBe("none found");
	});

	it("is met when the README links both the game and a demo video", () => {
		const outcome = roblox("https://github.com/o/r", {
			readme: readmeOf(
				`# G\n\n[Play](${game})\n\n[Demo video](https://youtu.be/abc123)\n`,
			),
			page: failed({ reason: "browser-cors" }),
		});
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("both the Roblox game and a demo video"),
		});
	});

	it("is met when the video's page links the game (the third layout)", () => {
		expect(
			roblox(youtube, {
				readme: readmeOf("# G\n"),
				page: read(pageOf({ links: [{ href: game, text: "Play the game" }] })),
			}).kind,
		).toBe("met");
	});

	it("is met when the description links the game and the README the video", () => {
		const outcome = runCheck(
			gamePlatformChecks,
			"GAME-ROBLOX",
			"https://github.com/o/r",
			["game-roblox"],
			{
				readme: readmeOf("# G\n\n[Demo video](https://youtu.be/abc123)\n"),
				page: failed({ reason: "browser-cors" }),
				submission: {
					codeUrl: "https://github.com/o/r",
					playableUrl: "https://github.com/o/r",
					description: `A game, published at ${game}`,
				},
			},
		);
		expect(outcome.kind).toBe("met");
	});

	it("is not met when the page links only one of the two, and names the missing one", () => {
		const onlyGame = roblox("https://github.com/o/r", {
			readme: readmeOf(`# G\n\n[Play](${game})\n`),
			page: failed({ reason: "browser-cors" }),
		});
		expect(onlyGame).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("does not link a demo video"),
		});
		const onlyVideo = roblox("https://github.com/o/r", {
			readme: readmeOf("# G\n\n[Demo](https://youtu.be/abc123)\n"),
			page: failed({ reason: "browser-cors" }),
		});
		expect(onlyVideo).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("does not link the Roblox game"),
		});
		const neither = roblox("https://github.com/o/r", {
			readme: readmeOf("# G\n"),
			page: failed({ reason: "browser-cors" }),
		});
		expect(neither).toMatchObject({
			summary: expect.stringContaining("the Roblox game or a demo video"),
		});
	});

	it("steps aside with no link", () => {
		expect(roblox("", { readme: readmeOf("# G\n") }).kind).toBe(
			"notApplicable",
		);
	});
});

describe("GAME-ROBLOX, with what Roblox said", () => {
	const game = "https://www.roblox.com/games/1818/Classic-Crossroads";
	const roblox = (more: Partial<Facts>) =>
		run("GAME-ROBLOX", game, { readme: readmeOf("# G\n"), ...more }, [
			"game-roblox",
		]);
	const standing = (
		state: Standing["state"],
		said: string,
	): Partial<Facts> => ({
		page: failed({ reason: "browser-cors" }),
		standings: [
			{
				link: game,
				fact: read<Standing>({
					service: "roblox",
					link: game,
					asked: "https://www.roblox.com/games/1818",
					state,
					said,
				}),
			},
		],
	});

	it("is not met for a game Roblox has no page for, saying what it said", () => {
		expect(
			roblox(
				standing(
					"missing",
					"Roblox answered 404: there is no game at this link",
				),
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("there is no game at this link"),
		});
	});

	it("narrows the question to the age and the video when the game's page opens", () => {
		const outcome = asked(
			"GAME-ROBLOX",
			roblox(standing("open", "Roblox shows the game Classic Crossroads")),
		);
		expect(outcome).toMatchObject({
			summary:
				"The game's page opens on Roblox (Roblox shows the game Classic Crossroads). Is it published for all ages, or for 16+ with a demo video linked from the same page?",
		});
		expect(value(outcome, "What Roblox said")).toBe(
			"Roblox shows the game Classic Crossroads",
		);
	});

	it("asks the whole question, saying why, when Roblox could not be read", () => {
		const outcome = asked(
			"GAME-ROBLOX",
			roblox({
				page: failed({ reason: "browser-cors" }),
				standings: [{ link: game, fact: failed({ reason: "browser-cors" }) }],
			}),
		);
		expect(outcome).toMatchObject({
			summary: expect.stringContaining("Is the Roblox game published"),
		});
		expect(value(outcome, "What Roblox said")).toContain("not read");
	});
});
