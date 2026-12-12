import { describe, expect, it } from "vitest";
import { joinBlocks } from "./blocks.ts";

describe("joinBlocks", () => {
	it("puts a blank line between blocks", () => {
		expect(joinBlocks([["a", "b"], ["c"]])).toEqual(["a", "b", "", "c"]);
	});

	it("leaves out a block with no lines, so no blank line is doubled or leads", () => {
		expect(joinBlocks([[], ["a"], [], [], ["b"], []])).toEqual(["a", "", "b"]);
	});

	it("gives no lines for no blocks", () => {
		expect(joinBlocks([])).toEqual([]);
		expect(joinBlocks([[], []])).toEqual([]);
	});
});
