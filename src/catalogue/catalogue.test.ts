import { describe, expect, it } from "vitest";
import { factKeys } from "../model/fact.ts";
import { projectTypes } from "../model/project-type.ts";
import { areas } from "../model/rule.ts";
import { ruleById, rules } from "./index.ts";
import { sources } from "./sources.ts";

function strings(value: unknown): string[] {
	if (typeof value === "string") return [value];
	if (Array.isArray(value)) return value.flatMap(strings);
	if (value && typeof value === "object") {
		return Object.values(value).flatMap(strings);
	}
	return [];
}

// Written from the rule tables of docs/ship-requirements.md, sections 1 to 6 and 8 to 10.
const idsFromTheDocs = [
	"FIELD-CODE-URL",
	"FIELD-PLAY-URL",
	"FIELD-SHOT",
	"FIELD-DESC",
	"CODE-URL-VALID",
	"CODE-HOST",
	"CODE-PUBLIC",
	"CODE-NOT-EMPTY",
	"CODE-FULL",
	"README-PRESENT",
	"README-WHAT",
	"README-SETUP",
	"README-RUN",
	"README-TECH",
	"README-NOT-TEMPLATE",
	"README-SUBSTANCE",
	"README-IMAGE",
	"README-DEMO-LINK",
	"HIST-MULTI",
	"HIST-SPREAD",
	"HIST-STORY",
	"HIST-SIGNIFICANT",
	"LIC-PRESENT",
	"LIC-OPEN",
	"LIC-CREDIT",
	"PLAY-URL-VALID",
	"PLAY-NOT-LOCAL",
	"PLAY-PUBLIC",
	"PLAY-REACHABLE",
	"PLAY-NOT-REPO",
	"PLAY-NOT-SOURCE-RELEASE",
	"PLAY-FORM",
	"PLAY-NOT-VIDEO",
	"PLAY-ONE-PLATFORM",
	"PLAY-NOT-ALGO",
	"PLAY-NO-BUILD",
	"PLAY-NO-TECH",
	"PLAY-SETUP-TIME",
	"PLAY-WORKS",
	"HOST-WEB-DISALLOWED",
	"HOST-WEB-SLOW",
	"HOST-WEB-EPHEMERAL",
	"HOST-NOTEBOOK",
	"HOST-VIDEO-DISALLOWED",
	"HOST-VIDEO-PREFERRED",
	"SHOT-IMAGE-TYPE",
	"SHOT-STATIC",
	"SHOT-LOADS",
	"SHOT-STABLE",
	"SHOT-SIZE",
	"SHOT-REPRESENTS",
	"DESC-CLEAR",
	"DESC-MATCHES",
];

// The Level column of those tables, and the rules of the Assisted questions table in those sections.
const recommendedFromTheDocs = [
	"README-TECH",
	"README-IMAGE",
	"README-DEMO-LINK",
	"HIST-SPREAD",
	"HIST-STORY",
	"HIST-SIGNIFICANT",
	"LIC-PRESENT",
	"LIC-CREDIT",
	"HOST-VIDEO-PREFERRED",
	"SHOT-STABLE",
	"SHOT-SIZE",
];
const assistedFromTheDocs = [
	"CODE-FULL",
	"HIST-STORY",
	"LIC-CREDIT",
	"PLAY-PUBLIC",
	"PLAY-NOT-ALGO",
	"PLAY-NO-BUILD",
	"PLAY-NO-TECH",
	"PLAY-SETUP-TIME",
	"PLAY-WORKS",
	"SHOT-REPRESENTS",
	"DESC-MATCHES",
];

describe("the rule catalogue", () => {
	it("holds exactly the rules of sections 1 to 6 and 8 to 10 of the requirements page", () => {
		expect(rules.map((rule) => rule.id)).toEqual(idsFromTheDocs);
	});

	it("marks the recommended rules as the requirements page does", () => {
		const recommended = rules.filter((rule) => rule.level === "recommended");
		expect(recommended.map((rule) => rule.id).sort()).toEqual(
			[...recommendedFromTheDocs].sort(),
		);
	});

	it("marks the assisted rules as the assisted questions table does", () => {
		const assisted = rules.filter((rule) => rule.mode === "assisted");
		expect(assisted.map((rule) => rule.id).sort()).toEqual(
			[...assistedFromTheDocs].sort(),
		);
	});

	it("leaves only HIST-SIGNIFICANT to milestone 2", () => {
		const later = rules.filter((rule) => rule.milestone === 2);
		expect(later.map((rule) => rule.id)).toEqual(["HIST-SIGNIFICANT"]);
	});

	it("gives every rule a unique id shaped like README-SETUP", () => {
		const ids = rules.map((rule) => rule.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const id of ids) expect(id).toMatch(/^[A-Z]+(-[A-Z0-9]+)+$/);
	});

	it("finds each rule by its id", () => {
		for (const rule of rules) expect(ruleById.get(rule.id)).toBe(rule);
		expect(ruleById.size).toBe(rules.length);
	});

	it("cites at least one known source for every rule", () => {
		for (const rule of rules) {
			expect(rule.sources.length, rule.id).toBeGreaterThan(0);
			for (const { key } of rule.sources)
				expect(sources, rule.id).toHaveProperty(key);
		}
	});

	it("writes fix advice of 20 to 400 characters", () => {
		for (const rule of rules) {
			expect(rule.fix.length, rule.id).toBeGreaterThanOrEqual(20);
			expect(rule.fix.length, rule.id).toBeLessThanOrEqual(400);
		}
	});

	it("keeps titles short", () => {
		for (const rule of rules) {
			expect(rule.title.length, rule.id).toBeGreaterThan(0);
			expect(rule.title.length, rule.id).toBeLessThanOrEqual(80);
		}
	});

	it("asks a question for every assisted rule and for no other", () => {
		for (const rule of rules) {
			if (rule.mode === "assisted") {
				expect(rule.question?.text, rule.id).toMatch(/\?$/);
				expect(rule.question?.evidence.length, rule.id).toBeGreaterThan(0);
			} else {
				expect(rule.question, rule.id).toBeUndefined();
			}
		}
	});

	it("applies to all, to software, or to a list of known project types", () => {
		for (const rule of rules) {
			if (rule.appliesTo === "all" || rule.appliesTo === "software") continue;
			expect(rule.appliesTo.length, rule.id).toBeGreaterThan(0);
			expect(new Set(rule.appliesTo).size, rule.id).toBe(rule.appliesTo.length);
			for (const type of rule.appliesTo)
				expect(projectTypes, rule.id).toContain(type);
		}
	});

	it("names each needed fact once, from the known facts", () => {
		for (const rule of rules) {
			expect(new Set(rule.needs).size, rule.id).toBe(rule.needs.length);
			for (const need of rule.needs) expect(factKeys, rule.id).toContain(need);
		}
	});

	it("puts every rule in a known area", () => {
		for (const rule of rules) expect(areas, rule.id).toContain(rule.area);
	});

	it("spells Hack Club exactly in every string", () => {
		for (const rule of rules) {
			for (const text of strings(rule)) {
				for (const match of text.matchAll(/hack\s*club/gi)) {
					expect(match[0], rule.id).toBe("Hack Club");
				}
			}
		}
	});
});
