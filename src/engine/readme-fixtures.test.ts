import { describe, expect, it } from "vitest";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import type { Status } from "../model/outcome.ts";
import { checkSubmission } from "./check.ts";

// The README and reproducibility rules on the recorded public repositories (fixtures/NOTICE.md
// lists them). The submissions are made up (the Playable URL is the repository's own GitHub Pages
// address); each row was read by hand against the recorded README.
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
	// an unchanged Create React App README
	FIXITPIXEL__Trendify: [
		..."pass fail warn warn warn fail pass warn warn na pass".split(" "),
	] as Status[],
	// a README of one line and a command list; no type is known, so the rules for one type do not run
	"SydX-pages__tuido": [
		..."pass pass warn pass warn pass fail warn na warn pass".split(" "),
	] as Status[],
	// a Create React App README with the author's own picture
	"Yogesh-9680__Todo-app": [
		..."pass fail warn warn warn fail pass pass warn na pass".split(" "),
	] as Status[],
	"ednanf__react-swiftstacks": [
		..."pass pass pass pass pass pass pass warn warn pass pass".split(" "),
	] as Status[],
	pod4g__hiper: [
		..."pass pass pass pass warn pass pass pass warn pass warn".split(" "),
	] as Status[],
	"ramazancetinkaya__snake-game": [
		..."pass pass pass pass pass pass pass warn pass na pass".split(" "),
	] as Status[],
};

describe("the README and reproducibility rules on recorded repositories", () => {
	it.each(Object.entries(expected))("%s", async (slug, statuses) => {
		const [owner, name] = slug.split("__");
		const transport = await loadFixture(fixtureFolder(slug));
		const { report } = await checkSubmission(
			{
				codeUrl: `https://github.com/${owner}/${name}`,
				playableUrl: `https://${owner?.toLowerCase()}.github.io/${name}/`,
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
