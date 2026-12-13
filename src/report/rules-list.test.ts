import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import type { RuleMeta } from "../model/rule.ts";
import { rulesToJson, rulesToText } from "./rules-list.ts";
import type { Style } from "./style.ts";
import { timeOrMoneyWords } from "./test-report.ts";

// Synthetic rules: hand-made, not the catalogue.
const small: RuleMeta[] = [
	{
		id: "CODE-ONE",
		title: "The first code rule",
		area: "code",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [{ key: "F", section: "Code URL, item 1" }],
		fix: "Fix the first.",
	},
	{
		id: "README-LONGER-ID",
		title: "A later README rule",
		area: "readme",
		appliesTo: ["cli", "library"],
		level: "recommended",
		mode: "assisted",
		milestone: 2,
		needs: [],
		sources: [{ key: "H1" }, { key: "G1" }],
		fix: "Fix the second.",
		question: { text: "Is it so?", evidence: ["One", "Two"] },
	},
];

describe("rulesToText", () => {
	it("lists the rules by area, in the order of the guidelines, with the facts of each beneath it", () => {
		expect(rulesToText(small)).toBe(
			[
				"Code URL",
				"  CODE-ONE          The first code rule",
				"                    required, automated, all",
				"",
				"README",
				"  README-LONGER-ID  A later README rule  (later)",
				"                    recommended, assisted, cli, library",
				"",
				"2 rules, 1 of them planned for a later version.",
				"",
			].join("\n"),
		);
	});

	it("styles the area, the id and the facts when given a style", () => {
		const tagged: Style = (looks, text) => `<${looks.join("+")}>${text}</>`;
		const text = rulesToText(small, tagged);
		expect(text).toContain("<bold>Code URL</>");
		expect(text).toContain(`<bold>CODE-ONE${" ".repeat(8)}</>`);
		expect(text).toContain("<dim>required, automated, all</>");
	});

	it("lists every rule of the catalogue once", () => {
		const text = rulesToText(rules);
		for (const rule of rules) {
			expect(text.split(`  ${rule.id} `).length - 1, rule.id).toBe(1);
		}
		expect(text).toContain(`${rules.length} rules.`);
	});

	it("does not mention a later version when every rule is checked", () => {
		const text = rulesToText(small.slice(0, 1));
		expect(text).not.toContain("later");
		expect(text.trimEnd().endsWith("1 rules.")).toBe(true);
	});

	it("says nothing about hours or money", () => {
		expect(rulesToText(rules)).not.toMatch(timeOrMoneyWords);
	});
});

describe("rulesToJson", () => {
	const parsed = JSON.parse(rulesToJson(small));

	it("is versioned and holds one entry for each rule, in order", () => {
		expect(parsed.schemaVersion).toBe(1);
		expect(parsed.rules.map((r: { id: string }) => r.id)).toEqual([
			"CODE-ONE",
			"README-LONGER-ID",
		]);
	});

	it("gives the facts of a rule, the first version as milestone 1 and a later one as 2", () => {
		expect(parsed.rules[0]).toEqual({
			id: "CODE-ONE",
			title: "The first code rule",
			area: "code",
			appliesTo: "all",
			level: "required",
			mode: "automated",
			milestone: 1,
			fix: "Fix the first.",
			sources: [
				{
					title: "Required Submission Fields",
					url: "https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields",
					section: "Code URL, item 1",
				},
			],
		});
		expect(parsed.rules[1].milestone).toBe(2);
		expect(parsed.rules[1].appliesTo).toEqual(["cli", "library"]);
	});

	it("keeps the question of an assisted rule and leaves it out of the others", () => {
		expect(parsed.rules[1].question).toEqual({
			text: "Is it so?",
			evidence: ["One", "Two"],
		});
		expect(parsed.rules[0]).not.toHaveProperty("question");
	});

	it("cites only the pages that are not about time records", () => {
		expect(parsed.rules[1].sources).toHaveLength(1);
		expect(parsed.rules[1].sources[0].url).toContain("stardance");
	});

	it("is the whole catalogue for the real rules, with no word about hours or money", () => {
		const text = rulesToJson(rules);
		expect(JSON.parse(text).rules).toHaveLength(rules.length);
		expect(text).not.toMatch(timeOrMoneyWords);
		expect(text.endsWith("}\n")).toBe(true);
	});
});
