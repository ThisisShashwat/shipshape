import { describe, expect, it } from "vitest";
import { ruleById, rules } from "../catalogue/index.ts";
import { programs } from "../catalogue/programs/index.ts";
import { ruleScopes, searchPrograms, searchRules } from "./rules-view.ts";

describe("searchPrograms", () => {
	const ids = (found: typeof programs) =>
		found.flatMap((pack) => pack.rules.map((rule) => rule.id));

	it("finds every rule of every program for a search of nothing", () => {
		expect(ids(searchPrograms(programs, "", "all"))).toEqual(ids(programs));
	});

	it("looks in the program's name, the id, the title, the page's words and the advice, every word of it", () => {
		expect(ids(searchPrograms(programs, "gerbers", "all"))).toEqual([
			"PROG-MACONDO-4",
		]);
		expect(ids(searchPrograms(programs, "MCREATOR modrinth", "all"))).toEqual(
			[],
		);
		expect(ids(searchPrograms(programs, "prog-polygon", "all"))).toEqual([
			"PROG-POLYGON-1",
			"PROG-POLYGON-2",
		]);
		expect(ids(searchPrograms(programs, "twisted railway", "all"))).toEqual([
			"PROG-TWISTED-1",
		]);
	});

	it("leaves out a program none of whose rules match, and keeps the rest of a program that has one", () => {
		const found = searchPrograms(programs, "minsdk", "all");
		expect(found.map((pack) => pack.id)).toEqual(["horizons"]);
		expect(found[0]?.rules).toHaveLength(1);
	});

	it("shows none for the rules of later versions, which are not the programs'", () => {
		expect(searchPrograms(programs, "", "later")).toEqual([]);
		expect(searchPrograms(programs, "", "version-1")).toHaveLength(
			programs.length,
		);
	});
});

const ids = (list: readonly { id: string }[]) => list.map((rule) => rule.id);

describe("searchRules", () => {
	it("finds every rule for an empty search or one of spaces", () => {
		expect(searchRules(rules, "", "all")).toHaveLength(rules.length);
		expect(searchRules(rules, "   ", "all")).toHaveLength(rules.length);
	});

	it("finds a rule by its id, in any case", () => {
		expect(ids(searchRules(rules, "readme-setup", "all"))).toContain(
			"README-SETUP",
		);
		expect(ids(searchRules(rules, "README-SETUP", "all"))).toContain(
			"README-SETUP",
		);
	});

	it("needs every word of the search, in any order and in any part of the rule", () => {
		const found = searchRules(rules, "setup readme", "all");
		expect(ids(found)).toContain("README-SETUP");
		for (const rule of found) {
			const text = JSON.stringify(rule).toLowerCase();
			expect(text).toContain("readme");
			expect(text).toContain("setup");
		}
		expect(searchRules(rules, "readme zzzznotaword", "all")).toEqual([]);
	});

	it("looks in the title, the fix advice, the question and the area", () => {
		const byTitle = ruleById.get("PLAY-WORKS")?.title ?? "";
		expect(ids(searchRules(rules, byTitle, "all"))).toContain("PLAY-WORKS");
		const fix = ruleById.get("LIC-PRESENT")?.fix ?? "";
		expect(
			ids(searchRules(rules, fix.split(/\s+/).slice(0, 4).join(" "), "all")),
		).toContain("LIC-PRESENT");
		const question = ruleById.get("PLAY-WORKS")?.question?.text ?? "";
		expect(ids(searchRules(rules, question, "all"))).toContain("PLAY-WORKS");
		expect(ids(searchRules(rules, "hardware files", "all"))).toContain(
			"HW-BOM",
		);
	});
});

describe("the scopes", () => {
	// Every rule of the catalogue is checked now, so a rule left for a later version is made by hand.
	const planned = {
		...(rules[0] as (typeof rules)[number]),
		id: "SYNTHETIC-LATER",
		title: "A rule that is significant, planned for later",
		milestone: 2 as const,
	};
	const withLater = [...rules, planned];

	it("split the rules into version 1 and later, with nothing lost or counted twice", () => {
		const first = searchRules(withLater, "", "version-1");
		const later = searchRules(withLater, "", "later");
		expect(first.length + later.length).toBe(withLater.length);
		expect(ids(later)).toEqual(["SYNTHETIC-LATER"]);
		expect(first.every((rule) => rule.milestone === undefined)).toBe(true);
		expect(searchRules(rules, "", "later")).toEqual([]);
	});

	it("combine with a search", () => {
		expect(
			ids(searchRules(withLater, "significant", "version-1")),
		).not.toContain("SYNTHETIC-LATER");
		expect(ids(searchRules(withLater, "significant", "later"))).toEqual([
			"SYNTHETIC-LATER",
		]);
	});

	it("each have a label and a distinct id", () => {
		expect(new Set(ruleScopes.map((scope) => scope.id)).size).toBe(
			ruleScopes.length,
		);
		for (const scope of ruleScopes) expect(scope.label).not.toBe("");
	});
});
