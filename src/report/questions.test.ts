import { describe, expect, it } from "vitest";
import type { Result, Status } from "../model/outcome.ts";
import type { ProgramResult } from "../model/report.ts";
import {
	answerChoices,
	isOpen,
	openIds,
	questionOf,
	ruleQuestion,
} from "./questions.ts";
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

describe("for a rule of a program's pack", () => {
	const asked = (
		status: Status,
		more: Partial<ProgramResult> = {},
	): ProgramResult => ({
		...result("PROG-FABRICATE-1", status),
		title: "A bill of materials",
		level: "required",
		says: "A bill of materials as a CSV file.",
		asks: "Is parts.csv the bill of materials?",
		...more,
	});

	it("asks the question its candidate raised, while it waits and after an answer", () => {
		expect(questionOf(asked("review"))?.text).toBe(
			"Is parts.csv the bill of materials?",
		);
		expect(questionOf(asked("pass", { answer: "yes" }))).toBeDefined();
		expect(questionOf(asked("review", { answer: "unsure" }))).toBeDefined();
	});

	it("asks nothing when no candidate raised one, whatever the status", () => {
		const decided = { asks: undefined };
		expect(questionOf(asked("fail", decided))).toBeUndefined();
		expect(questionOf(asked("review", decided))).toBeUndefined();
		expect(isOpen(asked("review", decided))).toBe(false);
	});

	it("is open until it is answered, and the answer closes it, 'not sure' included", () => {
		expect(isOpen(asked("review"))).toBe(true);
		expect(isOpen(asked("pass", { answer: "yes" }))).toBe(false);
		expect(isOpen(asked("review", { answer: "unsure" }))).toBe(false);
		expect([...openIds([asked("review")])]).toEqual(["PROG-FABRICATE-1"]);
	});

	it("is found by ruleQuestion even when nothing waits", () => {
		expect(ruleQuestion(asked("fail"))?.text).toContain("parts.csv");
		expect(ruleQuestion(result("PLAY-WORKS", "fail"))?.text).toContain("work");
		expect(ruleQuestion(result("README-PRESENT", "pass"))).toBeUndefined();
	});
});

describe("for an automated rule that read a README in another language", () => {
	const asked = (status: Status, more: Partial<Result> = {}): Result =>
		result("README-SETUP", status, {
			asks: 'Reading the README yourself, does the project meet this rule: "The README explains how to set the project up"?',
			...more,
		});

	it("asks the question the result carries, while it waits and after an answer", () => {
		expect(questionOf(asked("review"))?.text).toContain(
			"The README explains how to set the project up",
		);
		expect(questionOf(asked("pass", { answer: "yes" }))).toBeDefined();
		expect(questionOf(asked("fail", { answer: "no" }))).toBeDefined();
	});

	it("is open until it is answered, and 'not sure' counts as an answer", () => {
		expect(isOpen(asked("review"))).toBe(true);
		expect(isOpen(asked("pass", { answer: "yes" }))).toBe(false);
		expect(isOpen(asked("review", { answer: "unsure" }))).toBe(false);
		expect([...openIds([asked("review")])]).toEqual(["README-SETUP"]);
	});

	it("asks nothing for the same rule when the data decided it, as before", () => {
		expect(questionOf(result("README-SETUP", "fail"))).toBeUndefined();
		expect(questionOf(result("README-SETUP", "review"))).toBeUndefined();
		expect(isOpen(result("README-SETUP", "review"))).toBe(false);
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
