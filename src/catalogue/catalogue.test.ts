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

// The state shipshape adds itself: no page of the guidelines has it, so it cites nothing.
const ownRules = ["VERDICT-OPEN"];

describe("the rule catalogue", () => {
	it("holds the 117 rules of the requirements page", () => {
		expect(rules).toHaveLength(117);
	});

	it("leaves only HIST-SIGNIFICANT to milestone 2", () => {
		const later = rules.filter((rule) => rule.milestone === 2);
		expect(later.map((rule) => rule.id)).toEqual(["HIST-SIGNIFICANT"]);
	});

	it("leaves the verdict and report rules to the engine and the report writer", () => {
		const own = rules.filter((rule) => rule.implementedBy);
		expect(own.map((rule) => [rule.id, rule.implementedBy])).toEqual([
			["VERDICT-READY", "engine"],
			["VERDICT-CHANGES", "engine"],
			["VERDICT-NOT-ELIGIBLE", "engine"],
			["VERDICT-OPEN", "engine"],
			["REPORT-EVIDENCE", "engine"],
			["REPORT-COMMENT", "report"],
		]);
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

	it("cites a known source for every rule that comes from the guidelines", () => {
		for (const rule of rules) {
			if (ownRules.includes(rule.id)) {
				expect(rule.sources, rule.id).toEqual([]);
				continue;
			}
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

	it("puts every rule in a known area, and uses every area", () => {
		for (const rule of rules) expect(areas, rule.id).toContain(rule.area);
		for (const area of areas) {
			expect(
				rules.some((rule) => rule.area === area),
				area,
			).toBe(true);
		}
	});

	it("keeps the rules of an area together, in the order of the areas", () => {
		const order = rules.map((rule) => areas.indexOf(rule.area));
		expect(order).toEqual([...order].sort((a, b) => a - b));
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
