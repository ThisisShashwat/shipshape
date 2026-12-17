// Synthetic: packs made by hand, to show when a program's rules make the check read more.
import { describe, expect, it } from "vitest";
import { spud } from "../catalogue/programs/spud.ts";
import { swirl } from "../catalogue/programs/swirl.ts";
import { factsOf, read } from "../checks/test-facts.ts";
import type { ProgramPack, ProgramRule } from "../model/program.ts";
import type { ProjectType } from "../model/project-type.ts";
import { lacksProgramFacts, neededFacts } from "./plan.ts";

const rule = (overrides: Partial<ProgramRule>): ProgramRule => ({
	id: "PROG-MINI-1",
	title: "No CSS in the pages",
	level: "required",
	appliesTo: "all",
	predicate: { kind: "pagesWithout", feature: "css" },
	fix: "Take the styling out of the pages of the project.",
	says: "no css allowed on the pages",
	...overrides,
});

const packOf = (...rules: ProgramRule[]): ProgramPack => ({
	id: "mini",
	name: "Mini",
	page: "https://example.org/mini",
	readOn: "2026-12-13",
	rules,
});

describe("neededFacts with a program", () => {
	it("does not read the pages for the universal rules, or for no program", () => {
		expect(neededFacts(["web-app"]).has("pages")).toBe(false);
		expect(neededFacts(["web-app"], undefined).has("pages")).toBe(false);
	});

	it("reads the pages for a program that has a rule about what they hold", () => {
		expect(neededFacts(["web-app"], packOf(rule({}))).has("pages")).toBe(true);
	});

	it("does not read them for a program whose rules are about files and packages", () => {
		expect(neededFacts(["web-app"], spud).has("pages")).toBe(false);
	});

	it("reads them for a rule that counts a style tag as CSS, which a file rule cannot see", () => {
		for (const kind of ["cssPresent", "faviconPresent"] as const) {
			const pack = packOf(rule({ predicate: { kind } }));
			expect(neededFacts(["web-app"], pack).has("pages"), kind).toBe(true);
		}
		expect(neededFacts(["web-app"], swirl).has("pages")).toBe(true);
	});

	it("reads them for a rule whose condition or candidate is the page test", () => {
		const page = { kind: "pagesWithout", feature: "javascript" } as const;
		const files = { kind: "filesPresent", globs: ["a.css"] } as const;
		const conditional = packOf(
			rule({
				predicate: files,
				condition: { predicate: page, describes: "a page" },
			}),
		);
		const candidate = packOf(
			rule({
				predicate: files,
				candidate: { predicate: page, asks: "Does a page hold a script?" },
			}),
		);
		expect(neededFacts(["web-app"], conditional).has("pages")).toBe(true);
		expect(neededFacts(["web-app"], candidate).has("pages")).toBe(true);
	});

	it("does not read them when the rule is for other kinds of project", () => {
		const forGames = packOf(rule({ appliesTo: ["game-web"] }));
		expect(neededFacts(["web-app"], forGames).has("pages")).toBe(false);
		expect(neededFacts(["game-web"], forGames).has("pages")).toBe(true);
		expect(
			neededFacts(["cli"], packOf(rule({ appliesTo: "software" }))).has(
				"pages",
			),
		).toBe(true);
	});

	it("keeps what the universal rules need", () => {
		const without = neededFacts(["library"]);
		const withProgram = neededFacts(["library"], packOf(rule({})));
		for (const key of without) expect(withProgram.has(key)).toBe(true);
	});
});

describe("lacksProgramFacts", () => {
	const checked = (chosen: ProjectType[], withPages: boolean) => {
		const base = factsOf();
		return {
			...base,
			types: { ...base.types, chosen },
			...(withPages ? { pages: read({}) } : {}),
		};
	};

	it("is true for a check made without the pages when the program's rules read them", () => {
		expect(
			lacksProgramFacts(checked(["web-app"], false), packOf(rule({}))),
		).toBe(true);
		expect(lacksProgramFacts(checked(["web-app"], false), swirl)).toBe(true);
	});

	it("is false once the pages were read", () => {
		expect(
			lacksProgramFacts(checked(["web-app"], true), packOf(rule({}))),
		).toBe(false);
	});

	it("is false for a program whose rules read no page", () => {
		expect(lacksProgramFacts(checked(["web-app"], false), spud)).toBe(false);
	});

	it("is false when the rule that reads the pages is for other kinds of project", () => {
		const forGames = packOf(rule({ appliesTo: ["game-web"] }));
		expect(lacksProgramFacts(checked(["web-app"], false), forGames)).toBe(
			false,
		);
		expect(lacksProgramFacts(checked(["game-web"], false), forGames)).toBe(
			true,
		);
	});
});
