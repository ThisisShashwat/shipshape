import { describe, expect, it } from "vitest";
import {
	badgeHosts,
	headingExclusions,
	headingWords,
	mentionTerms,
	shellLanguages,
} from "../catalogue/readme-words.ts";
import { normalise } from "./words.ts";

const lists = [
	...Object.entries(headingWords).map(([kind, words]) => [
		`headingWords.${kind}`,
		words,
	]),
	...Object.entries(mentionTerms).map(([kind, words]) => [
		`mentionTerms.${kind}`,
		words,
	]),
] as [string, readonly string[]][];

describe("README word lists (data self-tests)", () => {
	it.each(lists)(
		"%s has no empty or repeated entry once normalised",
		(_name, words) => {
			const normalised = words.map(normalise);
			expect(normalised.every((word) => word !== "")).toBe(true);
			expect(new Set(normalised).size).toBe(normalised.length);
		},
	);

	it("keeps every exclusion word normalised", () => {
		for (const words of Object.values(headingExclusions)) {
			for (const word of words) expect(word).toBe(normalise(word));
		}
	});

	it("writes badge hosts and shell languages in lower case, without a scheme", () => {
		for (const host of badgeHosts) {
			expect(host).toBe(host.toLowerCase());
			expect(host).not.toMatch(/[/:]/);
		}
		for (const language of shellLanguages) {
			expect(language).toBe(language.toLowerCase());
		}
	});
});
