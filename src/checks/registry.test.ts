import { describe, expect, it } from "vitest";
import { ruleById, rules } from "../catalogue/index.ts";
import { checks } from "./registry.ts";

describe("the check registry", () => {
	it("holds a check only for a rule that is in the catalogue", () => {
		for (const id of checks.keys()) {
			expect(ruleById.has(id), `${id} has no rule`).toBe(true);
		}
	});

	// The honesty gate has ended: no rule of version 1 is left without a check, so a report can read
	// "ready". The rules of the verdict and the report are decided by the engine and the writers.
	it("holds a check for every rule of version 1 that is not decided by the engine or the report", () => {
		const unchecked = rules
			.filter((rule) => rule.implementedBy === undefined)
			.filter((rule) => rule.milestone === undefined)
			.filter((rule) => !checks.has(rule.id))
			.map((rule) => rule.id);
		expect(unchecked).toEqual([]);
	});

	it("holds no check for the rules the engine or the report decides, or for version 2 rules", () => {
		for (const id of checks.keys()) {
			const rule = ruleById.get(id);
			expect(rule?.implementedBy, `${id} is decided elsewhere`).toBeUndefined();
			expect(rule?.milestone, `${id} is for version 2`).toBeUndefined();
		}
	});
});
