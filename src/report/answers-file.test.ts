import { describe, expect, it } from "vitest";
import { answersFile } from "./answers-file.ts";

describe("answersFile", () => {
	it("is a JSON object of rule ids to answers, in the order of the ids, ending in a newline", () => {
		const text = answersFile({
			"PLAY-WORKS": "no",
			"CODE-FULL": "yes",
			"HIST-STORY": "unsure",
		});
		expect(text).toBe(
			'{\n  "CODE-FULL": "yes",\n  "HIST-STORY": "unsure",\n  "PLAY-WORKS": "no"\n}\n',
		);
	});

	it("is the same text for the same answers whatever order they were given in", () => {
		expect(answersFile({ B: "yes", A: "no" })).toBe(
			answersFile({ A: "no", B: "yes" }),
		);
	});

	it("is an empty object for no answers", () => {
		expect(answersFile({})).toBe("{}\n");
	});
});
