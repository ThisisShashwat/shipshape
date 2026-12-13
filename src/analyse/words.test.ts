import { describe, expect, it } from "vitest";
import {
	containsPhrase,
	countWords,
	fold,
	hasSymbol,
	namesAsWritten,
	normalise,
	termsIn,
} from "./words.ts";

describe("hasSymbol", () => {
	it.each([
		["C++", true],
		["C#", true],
		["F#", true],
		["Objective-C++", true],
		["Python", false],
		["Visual Basic .NET", false],
	])("%s: %s", (name, expected) => {
		expect(hasSymbol(name)).toBe(expected);
	});
});

describe("namesAsWritten", () => {
	it.each([
		["Written in C++.", "C++"],
		["a C++17 compiler", "C++"],
		["C/C++ projects", "C++"],
		["(c++)", "C++"],
		["C++\nline two", "C++"],
		["needs C#12", "C#"],
	])("finds %j naming %s", (text, name) => {
		expect(namesAsWritten(text, name)).toBe(true);
	});

	it.each([
		["plan C", "C++"],
		["A, B, C.", "C++"],
		["grade C+", "C++"],
		["C+++", "C++"],
		["ABC++", "C++"],
		["plan C", "C#"],
		["C##", "C#"],
	])("does not find %j naming %s", (text, name) => {
		expect(namesAsWritten(text, name)).toBe(false);
	});
});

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

describe("normalise and fold of a long text (the result is remembered)", () => {
	const long = (word: string) => `${`${word}, `.repeat(60)}Quick-start 🚀!`;

	it("gives the same answer each time, and the right one for texts that differ by a little", () => {
		const first = long("alpha");
		const second = long("beta");
		expect(first.length).toBeGreaterThan(200);
		const expected = `${"alpha ".repeat(60)}quick start`;
		expect(normalise(first)).toBe(expected);
		expect(normalise(first)).toBe(expected);
		expect(normalise(second)).toBe(`${"beta ".repeat(60)}quick start`);
		expect(normalise(`${first}x`)).toBe(`${expected} x`);
	});

	it("stays right after more long texts than it remembers have gone through", () => {
		const texts = Array.from({ length: 40 }, (_, i) => long(`word${i}`));
		const answers = texts.map((text) => normalise(text));
		expect(texts.map((text) => normalise(text))).toEqual(answers);
		expect(answers[0]).toBe(`${"word0 ".repeat(60)}quick start`);
		expect(fold(long("battery"))).toBe(`${"battery ".repeat(60)}quick start`);
		expect(fold(long("batteries"))).toBe(`${"battery ".repeat(60)}quick start`);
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
