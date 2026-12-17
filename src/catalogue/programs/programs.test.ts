// The schema of the program packs: what every pack and every pack rule must have, whatever the program.
import { describe, expect, it } from "vitest";
import { isCalendarDate } from "../../model/calendar-date.ts";
import type { Predicate } from "../../model/program.ts";
import { projectTypes } from "../../model/project-type.ts";
import { bomHeadings } from "../bom-words.ts";
import { ruleById } from "../index.ts";
import { programById, programs } from "./index.ts";

const allRules = programs.flatMap((pack) => pack.rules);

/** Every string a pack holds, to check the spelling of names in all of them. */
function strings(value: unknown): string[] {
	if (typeof value === "string") return [value];
	if (Array.isArray(value)) return value.flatMap(strings);
	if (typeof value === "object" && value !== null) {
		return Object.values(value).flatMap(strings);
	}
	return [];
}

/** The lists of words, globs, names and hosts a predicate holds. */
function listsOf(predicate: Predicate): readonly string[] {
	switch (predicate.kind) {
		case "languagesWithin":
			return predicate.allowed;
		case "filesPresent":
		case "filesAbsent":
			return predicate.globs;
		case "dependenciesPresent":
		case "dependenciesAbsent":
			return predicate.names;
		case "sizeAtMostKb":
			return predicate.among;
		case "hostIn":
		case "hostNotIn":
			return predicate.hosts;
		case "readmeMentions":
		case "readmeSection":
			return predicate.words;
		case "topicsAtLeast":
		case "readmeImagesAtLeast":
		case "pagesWithout":
		case "cssPresent":
		case "faviconPresent":
			return ["-"];
	}
}

describe("the packs", () => {
	it("holds at least five programs, each with a lower-case id nobody else has", () => {
		expect(programs.length).toBeGreaterThanOrEqual(5);
		for (const pack of programs) expect(pack.id).toMatch(/^[a-z0-9]+$/);
		expect(new Set(programs.map((pack) => pack.id)).size).toBe(programs.length);
		expect([...programById.keys()].sort()).toEqual(
			programs.map((pack) => pack.id).sort(),
		);
	});

	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s: a name, an https page, the day it was read, and rules",
		(_id, pack) => {
			expect(pack.name.trim()).not.toBe("");
			expect(pack.page).toMatch(/^https:\/\/[^\s/]+\.[^\s/]+/);
			expect(pack.readOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
			expect(new Date(`${pack.readOn}T00:00:00Z`).toISOString()).toContain(
				pack.readOn,
			);
			expect(pack.rules.length).toBeGreaterThan(0);
		},
	);

	// What Hack Club's public list of programs said of each program, the day it was read, and the
	// end date it gave (none for a program with no date, or no entry): 2026-12-13 for the packs
	// written first, 2026-12-16 for the later ones (Fallen's status changed when the list was read
	// again), and 2026-12-17 for every pack with an end date, when the list was read for them. A pack
	// stays when its program ends, so a change here is a decision: the status or date of a program
	// changes, or a pack is retired on purpose.
	const onTheList = {
		bashed: ["ongoing", "2026-12-17", "2027-02-28"],
		boba: ["ongoing", "2026-12-13", undefined],
		cupid: ["ongoing", "2026-12-17", "2027-02-05"],
		expedition: ["ongoing", "2026-12-17", "2027-01-01"],
		fabricate: ["ongoing", "2026-12-17", "2026-12-31"],
		fallen: ["ended", "2026-12-17", "2026-12-14"],
		flavorless: ["ongoing", "2026-12-17", "2027-07-02"],
		folktale: ["ongoing", "2026-12-16", undefined],
		hackcraft: ["ongoing", "2026-12-17", "2026-12-31"],
		horizons: ["ended", "2026-12-17", "2026-08-31"],
		macondo: ["ended", "2026-12-17", "2026-08-15"],
		mipmap: ["ongoing", "2026-12-17", "2027-01-01"],
		polygon: ["ended", "2026-12-17", "2026-07-31"],
		spud: ["unlisted", "2026-12-13", undefined],
		storyboard: ["ongoing", "2026-12-17", "2027-02-28"],
		swirl: ["ongoing", "2026-12-13", undefined],
		torque: ["ongoing", "2026-12-17", "2026-12-30"],
		tty: ["ongoing", "2026-12-17", "2027-01-10"],
		twisted: ["ongoing", "2026-12-13", undefined],
	} as const;

	it("has a status for every pack, and no status for a program that has none", () => {
		expect(Object.keys(onTheList).sort()).toEqual(
			programs.map((pack) => pack.id).sort(),
		);
	});

	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s: the status the list gave it, the day it was read and its end date",
		(id, pack) => {
			const [status, observed, endDate] =
				onTheList[id as keyof typeof onTheList];
			expect(pack.status).toBe(status);
			expect(pack.statusObserved).toBe(observed);
			expect(pack.endDate).toBe(endDate);
		},
	);

	it("gives an end date only as a real day, beside a status", () => {
		for (const pack of programs) {
			if (pack.endDate === undefined) continue;
			expect(isCalendarDate(pack.endDate), pack.id).toBe(true);
			expect(pack.status, pack.id).toBeDefined();
		}
	});

	it("has no running program whose end date is before the day its status was read", () => {
		for (const pack of programs) {
			if (pack.status !== "ongoing" || pack.endDate === undefined) continue;
			expect(pack.endDate >= (pack.statusObserved ?? ""), pack.id).toBe(true);
		}
	});

	it("keeps the packs of programs that have ended", () => {
		const ended = programs.filter((pack) => pack.status === "ended");
		expect(ended.map((pack) => pack.id).sort()).toEqual([
			"fallen",
			"horizons",
			"macondo",
			"polygon",
		]);
	});

	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s: its rules are numbered PROG-<ID>-1, 2, 3 and so on",
		(id, pack) => {
			expect(pack.rules.map((rule) => rule.id)).toEqual(
				pack.rules.map((_, index) => `PROG-${id.toUpperCase()}-${index + 1}`),
			);
		},
	);

	it("never takes an id of a universal rule", () => {
		for (const rule of allRules) expect(ruleById.has(rule.id)).toBe(false);
	});

	it.each(allRules.map((rule) => [rule.id, rule] as const))(
		"%s: a title, advice for a maker, the page's sentence, and a valid audience",
		(_id, rule) => {
			expect(rule.title.trim()).not.toBe("");
			expect(rule.fix.length).toBeGreaterThanOrEqual(20);
			expect(rule.fix.length).toBeLessThanOrEqual(400);
			expect(rule.says.length).toBeGreaterThanOrEqual(10);
			expect(rule.says.length).toBeLessThanOrEqual(300);
			if (rule.page !== undefined) expect(rule.page).toMatch(/^https:\/\//);
			if (Array.isArray(rule.appliesTo)) {
				for (const type of rule.appliesTo) {
					expect(projectTypes).toContain(type);
				}
			} else {
				expect(["all", "software"]).toContain(rule.appliesTo);
			}
		},
	);

	it.each(
		allRules.flatMap((rule) => [
			[rule.id, rule.predicate] as const,
			...(rule.condition ? [[rule.id, rule.condition.predicate] as const] : []),
			...(rule.candidate ? [[rule.id, rule.candidate.predicate] as const] : []),
		]),
	)("%s: a predicate with something to look for", (_id, predicate) => {
		const list = listsOf(predicate);
		expect(list.length).toBeGreaterThan(0);
		for (const item of list) expect(item.trim()).not.toBe("");
		if (predicate.kind === "languagesWithin") {
			expect(predicate.minShare).toBeGreaterThan(0);
			expect(predicate.minShare).toBeLessThanOrEqual(1);
		}
		if (predicate.kind === "sizeAtMostKb")
			expect(predicate.kb).toBeGreaterThan(0);
		if (predicate.kind === "topicsAtLeast") {
			expect(predicate.count).toBeGreaterThan(0);
		}
		if (predicate.kind === "readmeImagesAtLeast") {
			expect(predicate.count).toBeGreaterThan(0);
		}
	});

	it("writes the names to look for in lower case, and the hosts as hosts", () => {
		for (const rule of allRules) {
			const { predicate } = rule;
			if (
				predicate.kind === "dependenciesPresent" ||
				predicate.kind === "dependenciesAbsent"
			) {
				for (const name of predicate.names)
					expect(name).toBe(name.toLowerCase());
			}
			if (
				predicate.kind === "readmeMentions" ||
				predicate.kind === "readmeSection"
			) {
				for (const word of predicate.words)
					expect(word).toBe(word.toLowerCase());
			}
			if (predicate.kind === "hostIn" || predicate.kind === "hostNotIn") {
				for (const host of predicate.hosts) {
					expect(host).toMatch(/^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/);
				}
			}
		}
	});

	it("gives a condition a sentence to say what the rule is for", () => {
		for (const rule of allRules) {
			if (rule.condition) expect(rule.condition.describes.trim()).not.toBe("");
		}
	});

	it("gives a candidate a question, and only to a rule whose test reads a name that another name could meet", () => {
		const withCandidate = allRules.filter((rule) => rule.candidate);
		expect(withCandidate.length).toBeGreaterThan(0);
		for (const rule of withCandidate) {
			expect(rule.candidate?.asks).toContain("?");
			// a rule that rules something out is met by absence: a candidate would only make it ask about a file that is there
			expect(["filesPresent", "readmeSection"]).toContain(rule.predicate.kind);
		}
	});

	it("reads the headings of a parts list only among the words the hardware checks know", () => {
		const section = programById
			.get("fabricate")
			?.rules.find((rule) => rule.id === "PROG-FABRICATE-4")
			?.candidate?.predicate;
		if (section?.kind !== "readmeSection") throw new Error("no section");
		for (const word of section.words) expect(bomHeadings).toContain(word);
	});

	it("spells Hack Club exactly in every string", () => {
		for (const pack of programs) {
			for (const text of strings(pack)) {
				const prose = text.replace(/https?:\/\/\S+/g, "");
				for (const match of prose.matchAll(/hack\s*club/gi)) {
					expect(match[0], pack.id).toBe("Hack Club");
				}
			}
		}
	});
});
