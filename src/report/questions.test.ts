import { describe, expect, it } from "vitest";
import { answerChoices, isOpen, openIds, questionOf } from "./questions.ts";
import { result } from "./test-report.ts";

// Hand-made results (synthetic): the rule ids are real, the findings are not.

describe("answerChoices", () => {
	it("has one distinct key for each answer, the keys of the architecture doc", () => {
		expect(answerChoices.map((choice) => choice.key)).toEqual([
			"y",
			"n",
			"u",
			"a",
		]);
		expect(answerChoices.map((choice) => choice.answer)).toEqual([
			"yes",
			"no",
			"unsure",
			"na",
		]);
	});
});

describe("questionOf", () => {
	it("is the rule's question for an assisted rule waiting for an answer", () => {
		expect(questionOf(result("PLAY-WORKS", "review"))?.text).toContain("work");
	});

	it("is there for an assisted rule whose page could not be read, since the person can open it", () => {
		const unreadable = result("PLAY-WORKS", "review", {
			review: { kind: "unavailable", why: { reason: "browser-cors" } },
		});
		expect(questionOf(unreadable)).toBeDefined();
	});

	it("stays after the person answered, so the answer can be changed", () => {
		expect(
			questionOf(result("PLAY-WORKS", "pass", { answer: "yes" })),
		).toBeDefined();
		expect(
			questionOf(result("PLAY-WORKS", "na", { answer: "na" })),
		).toBeDefined();
	});

	it("is not there when the data decided an assisted rule, for an automated rule, or for a rule nobody knows", () => {
		expect(questionOf(result("PLAY-WORKS", "fail"))).toBeUndefined();
		expect(questionOf(result("PLAY-WORKS", "pass"))).toBeUndefined();
		expect(questionOf(result("README-PRESENT", "review"))).toBeUndefined();
		expect(questionOf(result("NOT-A-RULE", "review"))).toBeUndefined();
	});
});

describe("isOpen", () => {
	it("is a question waiting for any answer", () => {
		expect(isOpen(result("PLAY-WORKS", "review"))).toBe(true);
	});

	it("is not once answered, even with 'not sure', which leaves the rule for a person but is an answer", () => {
		expect(isOpen(result("PLAY-WORKS", "pass", { answer: "yes" }))).toBe(false);
		expect(isOpen(result("PLAY-WORKS", "review", { answer: "unsure" }))).toBe(
			false,
		);
	});

	it("is not for a result with no question", () => {
		expect(isOpen(result("README-PRESENT", "review"))).toBe(false);
		expect(isOpen(result("PLAY-WORKS", "fail"))).toBe(false);
	});
});

describe("openIds", () => {
	it("collects the questions waiting", () => {
		const results = [
			result("README-PRESENT", "pass"),
			result("PLAY-WORKS", "review"),
			result("CODE-PUBLIC", "fail"),
			result("PLAY-PUBLIC", "review"),
			result("HW-BOM", "na"),
		];
		expect([...openIds(results)].sort()).toEqual(["PLAY-PUBLIC", "PLAY-WORKS"]);
	});
});
