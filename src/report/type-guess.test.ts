import { describe, expect, it } from "vitest";
import { isUncertainGuess } from "./type-guess.ts";

const types = (
	chosen: string[],
	overridden: boolean,
	confidence: string,
): Parameters<typeof isUncertainGuess>[0] => ({
	chosen: chosen as never,
	detected: chosen as never,
	overridden,
	confidence,
});

describe("isUncertainGuess", () => {
	it.each(["medium", "low"])(
		"is a type detected with %s confidence",
		(confidence) => {
			expect(isUncertainGuess(types(["cli"], false, confidence))).toBe(true);
		},
	);

	it("is not a type detected with high confidence", () => {
		expect(isUncertainGuess(types(["cli"], false, "high"))).toBe(false);
	});

	it("is not a type the person chose, whatever the confidence of the guess it replaced", () => {
		expect(isUncertainGuess(types(["cli"], true, "low"))).toBe(false);
	});

	it("is not a type nobody knows, which has a message of its own", () => {
		expect(isUncertainGuess(types([], false, "low"))).toBe(false);
	});
});
