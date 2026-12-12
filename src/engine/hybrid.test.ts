import { describe, expect, it } from "vitest";
import { classifyUrl } from "../analyse/classify.ts";
import { rules } from "../catalogue/index.ts";
import { factsOf } from "../checks/test-facts.ts";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { RuleMeta } from "../model/rule.ts";
import { hybridAside } from "./hybrid.ts";
import { run } from "./run.ts";

// Every project here is hand-made (synthetic): the types and the link are what the rule looks at.
const rule = (id: string): RuleMeta => {
	const found = rules.find((candidate) => candidate.id === id);
	if (!found) throw new Error(`no rule ${id}`);
	return found;
};

function project(link: string, ...chosen: ProjectType[]): Facts {
	return factsOf({
		submission: {
			codeUrl: "https://github.com/o/r",
			playableUrl: link,
		},
		playableLink: classifyUrl(link),
		types: {
			detected: chosen,
			chosen,
			overridden: false,
			signals: [],
			confidence: "high",
		},
	});
}

const site = "https://o.github.io/app/";
const store = "https://play.google.com/store/apps/details?id=com.example.app";
const npm = "https://www.npmjs.com/package/thing";

describe("hybridAside: a project of two types needs one accepted form of any of them", () => {
	it("sets the mobile rule aside for a hosted web build of a mobile app that is also a web app, and says why", () => {
		const outcome = hybridAside(
			rule("MOB-DEMO-FORM"),
			project(site, "mobile-app", "web-app"),
		);
		expect(outcome).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("an accepted form for web-app"),
		});
		expect(outcome).toMatchObject({
			summary: expect.stringContaining("PLAY-FORM judges the link"),
		});
	});

	it("judges the rule as usual when the link is a form the rule's own type accepts", () => {
		expect(
			hybridAside(
				rule("MOB-DEMO-FORM"),
				project(store, "mobile-app", "web-app"),
			),
		).toBeUndefined();
	});

	it("judges the rule as usual when no type accepts the link", () => {
		expect(
			hybridAside(
				rule("MOB-DEMO-FORM"),
				project("https://example.com/file.txt", "mobile-app", "desktop-app"),
			),
		).toBeUndefined();
	});

	it("judges a project of one type as before", () => {
		expect(
			hybridAside(rule("MOB-DEMO-FORM"), project(site, "mobile-app")),
		).toBeUndefined();
	});

	it("sets the command-line rules aside for a command-line tool that is also a web app with a hosted link", () => {
		const facts = project(site, "cli", "web-app");
		for (const id of ["CLI-RELEASE", "PKG-EXISTS"]) {
			expect(hybridAside(rule(id), facts), id).toMatchObject({
				kind: "notApplicable",
			});
		}
	});

	it("judges the command-line rules when the link is a package page", () => {
		const facts = project(npm, "cli", "web-app");
		for (const id of ["CLI-RELEASE", "PKG-EXISTS"]) {
			expect(hybridAside(rule(id), facts), id).toBeUndefined();
		}
	});

	it("sets aside a rule of one of two types whose link the other type accepts, and not the other's own rule", () => {
		const facts = project(npm, "cli", "mobile-app");
		expect(hybridAside(rule("MOB-DEMO-FORM"), facts)).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("accepted form for cli"),
		});
		expect(hybridAside(rule("CLI-RELEASE"), facts)).toBeUndefined();
	});

	it("sets the web game host rule aside for a game for download whose link is its releases, since a README that says 'game' and a game topic also read as a web game", () => {
		const outcome = hybridAside(
			rule("GAME-WEB-HOST"),
			project("https://github.com/o/r/releases", "game-download", "game-web"),
		);
		expect(outcome).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("an accepted form for game-download"),
		});
	});

	it("judges the web game host rule when the link is a hosted site, or when the game is only a web game", () => {
		expect(
			hybridAside(
				rule("GAME-WEB-HOST"),
				project(site, "game-download", "game-web"),
			),
		).toBeUndefined();
		expect(
			hybridAside(
				rule("GAME-WEB-HOST"),
				project("https://github.com/o/r/releases", "game-web"),
			),
		).toBeUndefined();
	});

	it("never touches PLAY-FORM or a rule that does not judge the link", () => {
		const facts = project(site, "mobile-app", "web-app");
		expect(hybridAside(rule("PLAY-FORM"), facts)).toBeUndefined();
		expect(hybridAside(rule("README-SETUP"), facts)).toBeUndefined();
	});

	it("leaves a link that is not a web address to the rules that judge it", () => {
		expect(
			hybridAside(rule("MOB-DEMO-FORM"), project("", "mobile-app", "web-app")),
		).toBeUndefined();
	});
});

describe("run on a project of two types", () => {
	const statusOf = (facts: Facts, id: string) =>
		run(facts).results.find((result) => result.ruleId === id)?.status;

	it("does not fail the mobile rule for the hosted web build, and PLAY-FORM is met", () => {
		const facts = project(site, "mobile-app", "web-app");
		expect(statusOf(facts, "MOB-DEMO-FORM")).toBe("na");
		expect(statusOf(facts, "PLAY-FORM")).toBe("pass");
	});

	it("still fails the mobile rule for the same link when the project is only a mobile app", () => {
		expect(statusOf(project(site, "mobile-app"), "MOB-DEMO-FORM")).toBe("fail");
	});
});

describe("the rules that judge the link", () => {
	const flagged = rules.filter((candidate) => candidate.judgesLink === true);

	it("are the eleven written for one type, each applying to a list of types", () => {
		expect(flagged.map((candidate) => candidate.id).sort()).toEqual(
			[
				"BOT-INVITE",
				"CLI-RELEASE",
				"DESK-BUILD",
				"DOCK-PUBLISHED",
				"EXT-STORE",
				"GAME-DL-BUILD",
				"GAME-WEB-HOST",
				"LIB-RELEASE",
				"MOB-DEMO-FORM",
				"MOD-PUBLISHED",
				"PKG-EXISTS",
			].sort(),
		);
		for (const candidate of flagged) {
			expect(Array.isArray(candidate.appliesTo), candidate.id).toBe(true);
		}
	});
});
