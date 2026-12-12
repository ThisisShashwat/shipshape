import { describe, expect, it } from "vitest";
import { containsPhrase, countWords, normalise, termsIn } from "./words.ts";

describe("normalise", () => {
	it.each([
		["Getting  Started!", "getting started"],
		["Quick-start 🚀", "quick start"],
		["  What's New?  ", "what s new"],
		[".env file", "env file"],
		["Ünïcode Straße", "ünïcode straße"],
		["", ""],
		["🚀🎉", ""],
	])("%j becomes %j", (input, expected) => {
		expect(normalise(input)).toBe(expected);
	});
});

describe("countWords", () => {
	it.each([
		["", 0],
		["   ", 0],
		["one", 1],
		["a small, simple game", 4],
		["don't stop", 2],
		["well-known tool", 2],
		["see https://example.com/a/b?c=d for more", 3],
		["visit www.example.com now", 2],
		["日本語のテキスト", 8],
		["Hello 世界", 3],
		["---", 0],
		["v1.2.3", 3],
	])("%j has %i words", (input, expected) => {
		expect(countWords(input)).toBe(expected);
	});
});

describe("containsPhrase", () => {
	it("matches whole words only", () => {
		expect(containsPhrase("how to run it", "run")).toBe(true);
		expect(containsPhrase("running tests", "run")).toBe(false);
		expect(containsPhrase("the build step", "build")).toBe(true);
		expect(containsPhrase("built with love", "build")).toBe(false);
	});

	it("matches a multi-word phrase and never an empty one", () => {
		expect(containsPhrase("a quick start guide", "quick start")).toBe(true);
		expect(containsPhrase("quickly start", "quick start")).toBe(false);
		expect(containsPhrase("anything", "")).toBe(false);
	});
});

describe("termsIn", () => {
	it("returns the listed terms, as written, that the text contains", () => {
		const text =
			"Put your API key in the .env file, then run chmod +x start.sh";
		expect(
			termsIn(text, [".env", "api key", "chmod +x", "gatekeeper"]),
		).toEqual([".env", "api key", "chmod +x"]);
	});

	it("does not match inside a longer word", () => {
		expect(
			termsIn("The tokenizer and the secretary", ["token", "secret"]),
		).toEqual([]);
	});

	it("is not case sensitive", () => {
		expect(
			termsIn("Use WASD or the Arrow Keys", ["wasd", "arrow keys"]),
		).toEqual(["wasd", "arrow keys"]);
	});
});
