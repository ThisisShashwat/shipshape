import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import { checks } from "./registry.ts";

describe("the check registry", () => {
	it("holds a check only for a rule that is in the catalogue", () => {
		for (const id of checks.keys()) {
			expect(ruleById.has(id), `${id} has no rule`).toBe(true);
		}
	});

	it("holds no check for the rules the engine or the report decides, or for version 2 rules", () => {
		for (const id of checks.keys()) {
			const rule = ruleById.get(id);
			expect(rule?.implementedBy, `${id} is decided elsewhere`).toBeUndefined();
			expect(rule?.milestone, `${id} is for version 2`).toBeUndefined();
		}
	});
});
