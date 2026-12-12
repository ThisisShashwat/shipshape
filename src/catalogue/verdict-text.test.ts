import { describe, expect, it } from "vitest";
import { ruleById } from "./index.ts";
import { verdictText } from "./verdict-text.ts";

describe("verdictText", () => {
	it("has the four verdicts, each with a label, a meaning and what happens next", () => {
		expect(Object.keys(verdictText)).toEqual([
			"ready",
			"needs-changes",
			"not-eligible",
			"undecided",
		]);
		for (const text of Object.values(verdictText)) {
			expect(text.label.length).toBeGreaterThan(0);
			expect(text.summary.endsWith(".")).toBe(true);
			expect(text.next.endsWith(".")).toBe(true);
		}
	});

	it("says what the guidelines say about resubmitting", () => {
		expect(verdictText["needs-changes"].next).toMatch(/can be resubmitted/);
		expect(verdictText["not-eligible"].next).toMatch(
			/should not be resubmitted unless a spot-checker allows it/,
		);
	});

	it("names each verdict as the verdict rules of the catalogue do", () => {
		const titles = {
			ready: "VERDICT-READY",
			"needs-changes": "VERDICT-CHANGES",
			"not-eligible": "VERDICT-NOT-ELIGIBLE",
			undecided: "VERDICT-OPEN",
		} as const;
		for (const [verdict, id] of Object.entries(titles)) {
			const label = verdictText[verdict as keyof typeof titles].label;
			expect(ruleById.get(id)?.title.toLowerCase()).toContain(
				label.toLowerCase(),
			);
		}
	});
});
