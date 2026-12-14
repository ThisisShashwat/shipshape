import { describe, expect, it } from "vitest";
import { mayAsk, type Predicate, type ProgramRule } from "./program.ts";

const ruleWith = (
	predicate: Predicate,
	candidate?: ProgramRule["candidate"],
): ProgramRule => ({
	id: "PROG-X-1",
	title: "A rule",
	level: "required",
	appliesTo: "all",
	predicate,
	...(candidate ? { candidate } : {}),
	fix: "Fix it.",
	says: "The page says so.",
});

describe("mayAsk", () => {
	it("is true for a rule with a candidate, whatever its own test reads", () => {
		const candidate = {
			predicate: { kind: "filesPresent", globs: ["*.zip"] } as const,
			asks: "Is that it?",
		};
		expect(
			mayAsk(ruleWith({ kind: "filesPresent", globs: ["*.step"] }, candidate)),
		).toBe(true);
	});

	it("is true for a rule that looks for English words in the README", () => {
		expect(mayAsk(ruleWith({ kind: "readmeMentions", words: ["a"] }))).toBe(
			true,
		);
		expect(mayAsk(ruleWith({ kind: "readmeSection", words: ["a"] }))).toBe(
			true,
		);
	});

	it("is false for a rule that data alone decides in any language", () => {
		for (const predicate of [
			{ kind: "filesPresent", globs: ["a"] },
			{ kind: "readmeImagesAtLeast", count: 1 },
			{ kind: "hostIn", hosts: ["example.com"] },
			{ kind: "topicsAtLeast", count: 1 },
		] as const) {
			expect(mayAsk(ruleWith(predicate))).toBe(false);
		}
	});
});
