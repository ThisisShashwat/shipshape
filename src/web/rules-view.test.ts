import { describe, expect, it } from "vitest";
import { ruleById, rules } from "../catalogue/index.ts";
import { programs } from "../catalogue/programs/index.ts";
import { searchPrograms, searchRules } from "./rules-view.ts";

describe("searchPrograms", () => {
	const ids = (found: typeof programs) =>
		found.flatMap((pack) => pack.rules.map((rule) => rule.id));

	it("finds every rule of every program for a search of nothing", () => {
		expect(ids(searchPrograms(programs, ""))).toEqual(ids(programs));
	});

	it("looks in the program's name, the id, the title, the page's words and the advice, every word of it", () => {
		expect(ids(searchPrograms(programs, "easyeda equivalent"))).toEqual([
			"PROG-MACONDO-4",
		]);
		expect(ids(searchPrograms(programs, "MCREATOR modrinth"))).toEqual([]);
		expect(ids(searchPrograms(programs, "prog-polygon"))).toEqual([
			"PROG-POLYGON-1",
			"PROG-POLYGON-2",
		]);
		expect(ids(searchPrograms(programs, "twisted railway"))).toEqual([
			"PROG-TWISTED-1",
		]);
	});

	it("leaves out a program none of whose rules match, and keeps the rest of a program that has one", () => {
		const found = searchPrograms(programs, "minsdk");
		expect(found.map((pack) => pack.id)).toEqual(["horizons"]);
		expect(found[0]?.rules).toHaveLength(1);
	});
});

const ids = (list: readonly { id: string }[]) => list.map((rule) => rule.id);

describe("searchRules", () => {
	it("finds every rule for an empty search or one of spaces", () => {
		expect(searchRules(rules, "")).toHaveLength(rules.length);
		expect(searchRules(rules, "   ")).toHaveLength(rules.length);
	});

	it("finds a rule by its id, in any case", () => {
		expect(ids(searchRules(rules, "readme-setup"))).toContain("README-SETUP");
		expect(ids(searchRules(rules, "README-SETUP"))).toContain("README-SETUP");
	});

	it("needs every word of the search, in any order and in any part of the rule", () => {
		const found = searchRules(rules, "setup readme");
		expect(ids(found)).toContain("README-SETUP");
		for (const rule of found) {
			const text = JSON.stringify(rule).toLowerCase();
			expect(text).toContain("readme");
			expect(text).toContain("setup");
		}
		expect(searchRules(rules, "readme zzzznotaword")).toEqual([]);
	});

	it("looks in the title, the fix advice, the question and the area", () => {
		const byTitle = ruleById.get("PLAY-WORKS")?.title ?? "";
		expect(ids(searchRules(rules, byTitle))).toContain("PLAY-WORKS");
		const fix = ruleById.get("LIC-PRESENT")?.fix ?? "";
		expect(
			ids(searchRules(rules, fix.split(/\s+/).slice(0, 4).join(" "))),
		).toContain("LIC-PRESENT");
		const question = ruleById.get("PLAY-WORKS")?.question?.text ?? "";
		expect(ids(searchRules(rules, question))).toContain("PLAY-WORKS");
		expect(ids(searchRules(rules, "hardware files"))).toContain("HW-BOM");
	});
});
