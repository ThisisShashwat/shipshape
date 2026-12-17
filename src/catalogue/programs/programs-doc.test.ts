// docs/programs.md and the packs say the same: every pack, rule, page and reading date is on the
// page, and the page names no rule that is not in a pack.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projectTypes } from "../../model/project-type.ts";
import { programs } from "./index.ts";
import { parsePack, predicateKinds } from "./validate.ts";

const doc = readFileSync(
	new URL("../../../docs/programs.md", import.meta.url),
	"utf8",
);
const allRules = programs.flatMap((pack) => pack.rules);

describe("docs/programs.md", () => {
	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s: names its option, its page and the day it was read",
		(id, pack) => {
			expect(doc).toContain(`\`--program ${id}\``);
			expect(doc).toContain(pack.page);
			expect(doc).toContain(`Read on ${pack.readOn}`);
		},
	);

	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s: says its status, end date and the day they were read, in the table of which programs are running",
		(_id, pack) => {
			expect(doc).toContain(
				`| ${pack.name} | ${pack.status} | ${pack.endDate ?? "none given"} | ${pack.statusObserved} |`,
			);
		},
	);

	it("says that a pack stays after its program ends", () => {
		expect(doc).toContain("**A pack stays after its program ends.**");
	});

	it("lists every rule of every pack, with the page of a rule that has its own", () => {
		for (const rule of allRules) {
			expect(doc, rule.id).toContain(`\`${rule.id}\``);
			if (rule.page !== undefined) expect(doc, rule.id).toContain(rule.page);
		}
	});

	it("names no rule that is not in a pack (the example of a pack file, in a code block, aside)", () => {
		const prose = doc.replace(/```[\s\S]*?```/g, "");
		const named = new Set(prose.match(/PROG-[A-Z]+-\d+/g));
		expect([...named].sort()).toEqual(allRules.map((rule) => rule.id).sort());
	});

	it("holds an example of a pack file that is a pack, under an id no program has", () => {
		const block = /```json\n([\s\S]*?)```/.exec(doc)?.[1];
		expect(block, "a json block").toBeDefined();
		const checked = parsePack(block ?? "");
		expect(checked.ok ? [] : checked.errors).toEqual([]);
		expect(
			checked.ok && programs.some((pack) => pack.id === checked.pack.id),
		).toBe(false);
		// It shows a condition, a candidate and a rule of its own page, so that the example says what they look like.
		expect(
			checked.ok && checked.pack.rules.some((rule) => rule.condition),
		).toBe(true);
		expect(
			checked.ok && checked.pack.rules.some((rule) => rule.candidate),
		).toBe(true);
		expect(checked.ok && checked.pack.rules.some((rule) => rule.page)).toBe(
			true,
		);
	});

	it("lists each rule that has a candidate, in the table of rules that read a name", () => {
		const section =
			/## Rules that read a name[\s\S]*?(?=\n## )/.exec(doc)?.[0] ?? "";
		expect(section).not.toBe("");
		for (const rule of allRules.filter((rule) => rule.candidate)) {
			expect(section, rule.id).toContain(`\`${rule.id}\``);
		}
	});

	it("names every kind of test, for a file and for the editor", () => {
		for (const kind of predicateKinds)
			expect(doc, kind).toContain(`\`${kind}\``);
	});

	it("names every kind of project a rule may be for", () => {
		for (const type of projectTypes) expect(doc, type).toContain(type);
	});

	it("says each rule's level as the pack has it", () => {
		for (const rule of allRules) {
			const row = doc
				.split("\n")
				.find((line) => line.includes(`\`${rule.id}\``));
			expect(row, rule.id).toContain(`| ${rule.level} |`);
		}
	});
});
