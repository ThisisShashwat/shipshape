import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
} from "../fetch/fixture-disk.ts";
import type { Status } from "../model/outcome.ts";
import { checkSubmission } from "./check.ts";

// The README and reproducibility rules on the recorded public repositories (fixtures/NOTICE.md
// lists them). The submissions are made up; each row was read by hand against the recorded README.
// The Playable URL is a recorded page (fixtures/pages): snake-game's own GitHub Pages site, which its
// README links, for that row, and a page its README does not link, for the others.
const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

const rules = [
	"README-PRESENT",
	"README-WHAT",
	"README-SETUP",
	"README-RUN",
	"README-TECH",
	"README-NOT-TEMPLATE",
	"README-SUBSTANCE",
	"README-IMAGE",
	"README-DEMO-LINK",
	"REPRO-DEPS",
	"REPRO-ENV",
];

const expected: Record<string, Status[]> = {
	// hardware: the software rules do not apply
	Durburz__interphase: [
		..."pass pass na na na pass pass pass na na na".split(" "),
	] as Status[],
	// an unchanged Create React App README: its 306 words are the starter's, so README-SUBSTANCE fails too
	FIXITPIXEL__Trendify: [
		..."pass fail warn warn warn fail fail warn warn na pass".split(" "),
	] as Status[],
	// a README of one line and a command list; no type is known, so the rules for one type do not run;
	// its one language (Python) is named in its commands, which is enough for README-TECH
	"SydX-pages__tuido": [
		..."pass pass warn pass pass pass fail warn na warn pass".split(" "),
	] as Status[],
	// a Create React App README with the author's own picture: the words are the starter's, not counted
	"Yogesh-9680__Todo-app": [
		..."pass fail warn warn warn fail fail pass warn na pass".split(" "),
	] as Status[],
	"ednanf__react-swiftstacks": [
		..."pass pass pass pass pass pass pass warn warn pass pass".split(" "),
	] as Status[],
	// the three pictures of its README are on a host that answers "not found" now: README-IMAGE warns
	pod4g__hiper: [
		..."pass pass pass pass warn pass pass warn warn pass warn".split(" "),
	] as Status[],
	"ramazancetinkaya__snake-game": [
		..."pass pass pass pass pass pass pass warn pass na pass".split(" "),
	] as Status[],
};

describe("the README and reproducibility rules on recorded repositories", () => {
	it.each(Object.entries(expected))("%s", async (slug, statuses) => {
		const [owner, name] = slug.split("__");
		const transport = await loadFixtures([fixtureFolder(slug), pagesFolder]);
		const { report } = await checkSubmission(
			{
				codeUrl: `https://github.com/${owner}/${name}`,
				playableUrl:
					slug === "ramazancetinkaya__snake-game"
						? "https://ramazancetinkaya.github.io/snake-game/"
						: "https://ramazancetinkaya.github.io/snake-game/nothing-here",
				description: "A small project that does one thing well for people.",
			},
			transport,
			options,
		);
		const found = rules.map(
			(id) => report.results.find((result) => result.ruleId === id)?.status,
		);
		expect(found).toEqual(statuses);
		expect(transport.unrecorded).toEqual([]);
	});
});
