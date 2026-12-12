// docs/programs.md and the packs say the same: every pack, rule, page and reading date is on the
// page, and the page names no rule that is not in a pack.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { programs } from "./index.ts";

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

	it("lists every rule of every pack, with the page of a rule that has its own", () => {
		for (const rule of allRules) {
			expect(doc, rule.id).toContain(`\`${rule.id}\``);
			if (rule.page !== undefined) expect(doc, rule.id).toContain(rule.page);
		}
	});

	it("names no rule that is not in a pack", () => {
		const named = new Set(doc.match(/PROG-[A-Z]+-\d+/g));
		expect([...named].sort()).toEqual(allRules.map((rule) => rule.id).sort());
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
