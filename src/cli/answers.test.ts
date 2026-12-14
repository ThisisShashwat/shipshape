import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { ownCopy, packOf } from "../catalogue/programs/test-packs.ts";
import { answersFile } from "../report/answers-file.ts";
import { parseAnswers } from "./answers.ts";

describe("parseAnswers", () => {
	it("reads rule ids and answers", () => {
		expect(
			parseAnswers(
				JSON.stringify({
					"CODE-FULL": "yes",
					"ELIG-ORIGINAL": "no",
					"HIST-STORY": "unsure",
					"PLAY-WORKS": "na",
				}),
			),
		).toEqual({
			answers: {
				"CODE-FULL": "yes",
				"ELIG-ORIGINAL": "no",
				"HIST-STORY": "unsure",
				"PLAY-WORKS": "na",
			},
		});
	});

	it("reads an empty object as no answers", () => {
		expect(parseAnswers("{}")).toEqual({ answers: {} });
	});

	it("takes the id of every assisted rule of the catalogue", () => {
		const assisted = rules.filter((rule) => rule.mode === "assisted");
		const text = JSON.stringify(
			Object.fromEntries(assisted.map((rule) => [rule.id, "yes"])),
		);
		const parsed = parseAnswers(text);
		expect("answers" in parsed && Object.keys(parsed.answers)).toHaveLength(
			assisted.length,
		);
	});

	it("says when it is not JSON", () => {
		expect(parseAnswers("{ CODE-FULL: yes }")).toEqual({
			message: "the answers file is not valid JSON.",
		});
		expect(parseAnswers("")).toEqual({
			message: "the answers file is not valid JSON.",
		});
	});

	it.each(["[]", "null", '"yes"', "3", '["CODE-FULL"]'])(
		"says it must be an object, for %s",
		(text) => {
			const parsed = parseAnswers(text);
			expect("message" in parsed && parsed.message).toMatch(
				/must be a JSON object that maps rule ids to answers/,
			);
		},
	);

	it("names a rule id that does not exist, so a typo is not skipped", () => {
		expect(parseAnswers('{"CODE-FUL": "yes"}')).toEqual({
			message:
				"the answers file has a mistake:\n  'CODE-FUL' is not the id of a rule that takes an answer.",
		});
	});

	it("names a rule that exists but is decided by data and takes no answer", () => {
		const parsed = parseAnswers('{"CODE-PUBLIC": "yes"}');
		expect("message" in parsed && parsed.message).toContain(
			"'CODE-PUBLIC' is not the id of a rule that takes an answer.",
		);
	});

	it.each([
		['"maybe"', '"maybe"'],
		["true", "true"],
		["null", "null"],
		["1", "1"],
		['"YES"', '"YES"'],
	])("names an answer that is %s", (value, shown) => {
		const parsed = parseAnswers(`{"CODE-FULL": ${value}}`);
		expect("message" in parsed && parsed.message).toContain(
			`the answer for CODE-FULL must be yes, no, unsure or na, and is ${shown}.`,
		);
	});

	it("names every mistake, not only the first, and keeps no answer when there is one", () => {
		const parsed = parseAnswers(
			'{"CODE-FULL": "yes", "NOPE": "yes", "HIST-STORY": "sure"}',
		);
		expect(parsed).toEqual({
			message: [
				"the answers file has a mistake:",
				"  'NOPE' is not the id of a rule that takes an answer.",
				'  the answer for HIST-STORY must be yes, no, unsure or na, and is "sure".',
			].join("\n"),
		});
	});

	it("takes the id of an automated rule that looks for English words in the README, which a README in another language asks about", () => {
		expect(parseAnswers('{"README-SETUP": "yes", "GAME-HOWTO": "no"}')).toEqual(
			{ answers: { "README-SETUP": "yes", "GAME-HOWTO": "no" } },
		);
	});

	it("still names the id of an automated rule that never asks: its data decides it", () => {
		const parsed = parseAnswers('{"README-PRESENT": "yes"}');
		expect("message" in parsed && parsed.message).toContain(
			"'README-PRESENT' is not the id of a rule that takes an answer.",
		);
	});

	it("does not let an id like __proto__ through", () => {
		const parsed = parseAnswers('{"__proto__": "yes"}');
		expect("message" in parsed && parsed.message).toContain(
			"'__proto__' is not the id of a rule that takes an answer.",
		);
	});
});

describe("parseAnswers and the rules of a program's pack", () => {
	const message = (parsed: ReturnType<typeof parseAnswers>) =>
		"message" in parsed ? parsed.message : undefined;

	it("takes the id of a rule of a pack shipshape has that raises a question", () => {
		expect(
			parseAnswers('{"PROG-FABRICATE-1": "yes", "PROG-FALLEN-4": "no"}'),
		).toEqual({
			answers: { "PROG-FABRICATE-1": "yes", "PROG-FALLEN-4": "no" },
		});
	});

	it("takes the id of a rule that looks for English words in the README, which a README in another language raises a question for", () => {
		expect(
			parseAnswers('{"PROG-HORIZONS-1": "yes", "PROG-HORIZONS-2": "no"}'),
		).toEqual({
			answers: { "PROG-HORIZONS-1": "yes", "PROG-HORIZONS-2": "no" },
		});
	});

	it("names the id of a pack rule that never raises one: its data decides it", () => {
		expect(message(parseAnswers('{"PROG-FABRICATE-5": "yes"}'))).toContain(
			"'PROG-FABRICATE-5' is not the id of a rule that takes an answer.",
		);
	});

	it("takes a rule of the person's own pack only when that pack is given", () => {
		const own = ownCopy(packOf("fabricate"));
		const id = own.rules.find((rule) => rule.candidate)?.id as string;
		expect(message(parseAnswers(`{"${id}": "yes"}`))).toContain(
			`'${id}' is not the id of a rule that takes an answer.`,
		);
		expect(parseAnswers(`{"${id}": "yes"}`, own)).toEqual({
			answers: { [id]: "yes" },
		});
	});
});

describe("the file the web app and --ask write", () => {
	it("is read back as the answers it holds", () => {
		const answers = {
			"CODE-FULL": "yes",
			"ELIG-ORIGINAL": "no",
			"HIST-STORY": "unsure",
			"PLAY-WORKS": "na",
		} as const;
		expect(parseAnswers(answersFile(answers))).toEqual({ answers });
	});

	it("is read back when it holds no answer", () => {
		expect(parseAnswers(answersFile({}))).toEqual({ answers: {} });
	});
});
