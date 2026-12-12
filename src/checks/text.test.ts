import { describe, expect, it } from "vitest";
import { counted, excerpt, percent } from "./text.ts";

describe("counted", () => {
	it.each([
		[0, "0 commits"],
		[1, "1 commit"],
		[2, "2 commits"],
		[100, "100 commits"],
	])("%i is %s", (count, text) => {
		expect(counted(count, "commit")).toBe(text);
	});
});

describe("percent", () => {
	it.each([
		[0, "0%"],
		[0.704, "70%"],
		[0.705, "71%"],
		[1, "100%"],
	])("%f is %s", (share, text) => {
		expect(percent(share)).toBe(text);
	});
});

describe("excerpt", () => {
	it("puts a passage on one line", () => {
		expect(excerpt("  one\n\ntwo\tthree  ")).toBe("one two three");
	});

	it("keeps a passage of 200 characters whole and cuts a longer one", () => {
		expect(excerpt("a".repeat(200))).toBe("a".repeat(200));
		expect(excerpt("a".repeat(201))).toBe(`${"a".repeat(200)}...`);
	});
});
