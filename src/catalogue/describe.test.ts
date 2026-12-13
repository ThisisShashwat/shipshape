import { describe, expect, it } from "vitest";
import { projectTypes } from "../model/project-type.ts";
import { areas, type RuleMeta } from "../model/rule.ts";
import {
	appliesLabel,
	areaTitles,
	describeRules,
	programStatusLabel,
} from "./describe.ts";
import { rules } from "./index.ts";
import { programs } from "./programs/index.ts";

function rule(id: string, area: RuleMeta["area"]): RuleMeta {
	return {
		id,
		title: id,
		area,
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [],
		fix: "synthetic rule for a test",
	};
}

describe("appliesLabel", () => {
	it("says all and software as they are", () => {
		expect(appliesLabel("all")).toBe("all");
		expect(appliesLabel("software")).toBe("software");
	});

	it("lists a short list of types", () => {
		expect(appliesLabel(["cli", "library"])).toBe("cli, library");
		expect(appliesLabel(["hardware"])).toBe("hardware");
	});

	it("says a long list by what it leaves out", () => {
		const allButHardware = projectTypes.filter((type) => type !== "hardware");
		expect(appliesLabel(allButHardware)).toBe("all but hardware");
		const allButTwo = projectTypes.filter(
			(type) => type !== "hardware" && type !== "contribution",
		);
		expect(appliesLabel(allButTwo)).toBe("all but contribution, hardware");
	});

	it("gives every rule of the catalogue a label that is not empty", () => {
		for (const rule of rules) {
			expect(appliesLabel(rule.appliesTo).length, rule.id).toBeGreaterThan(0);
		}
	});
});

describe("programStatusLabel", () => {
	it.each([
		["upcoming", "upcoming, as of 2026-12-13"],
		["ongoing", "ongoing, as of 2026-12-13"],
		["ended", "ended, as of 2026-12-13"],
		["unlisted", "not in Hack Club's list of programs, as of 2026-12-13"],
	] as const)("says %s with the day", (status, label) => {
		expect(programStatusLabel({ status, statusObserved: "2026-12-13" })).toBe(
			label,
		);
	});

	it("says nothing for a pack with no status", () => {
		expect(programStatusLabel({})).toBeUndefined();
	});

	it("gives every program of the catalogue a label", () => {
		for (const pack of programs) {
			expect(programStatusLabel(pack), pack.id).toMatch(
				/, as of \d{4}-\d{2}-\d{2}$/,
			);
		}
	});
});

describe("describeRules", () => {
	it("groups rules by area in report order, keeping the order within an area", () => {
		const groups = describeRules([
			rule("B-1", "readme"),
			rule("A-1", "code"),
			rule("B-2", "readme"),
		]);
		expect(groups.map((group) => group.area)).toEqual(["code", "readme"]);
		expect(groups[1]?.rules.map((r) => r.id)).toEqual(["B-1", "B-2"]);
	});

	it("leaves out areas that have no rules", () => {
		expect(describeRules([])).toEqual([]);
		expect(describeRules([rule("X-1", "report")])).toHaveLength(1);
	});

	it("titles every area", () => {
		for (const area of areas) {
			expect(areaTitles[area].length, area).toBeGreaterThan(0);
		}
	});

	it("puts every rule of the catalogue in exactly one group", () => {
		const groups = describeRules(rules);
		expect(groups).toHaveLength(areas.length);
		expect(groups.flatMap((group) => group.rules.map((r) => r.id))).toEqual(
			rules.map((r) => r.id),
		);
	});
});
