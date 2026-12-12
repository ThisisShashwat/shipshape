import { describe, expect, it } from "vitest";
import { counted } from "./text.ts";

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
