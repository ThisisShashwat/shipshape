import { describe, expect, it } from "vitest";
import { result } from "../report/test-report.ts";
import {
	answerChoices,
	isOpen,
	nextOpen,
	openIds,
	questionOf,
	shownOrder,
	step,
} from "./questions.ts";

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

describe("shownOrder and openIds", () => {
	const results = [
		result("README-PRESENT", "pass"),
		result("PLAY-WORKS", "review"),
		result("CODE-PUBLIC", "fail"),
		result("PLAY-PUBLIC", "review"),
		result("HW-BOM", "na"),
	];

	it("lists the results as the page shows them: by area, what needs attention first, none for another kind of project", () => {
		expect(shownOrder(results)).toEqual([
			"CODE-PUBLIC",
			"README-PRESENT",
			"PLAY-WORKS",
			"PLAY-PUBLIC",
		]);
	});

	it("collects the questions waiting", () => {
		expect([...openIds(results)].sort()).toEqual(["PLAY-PUBLIC", "PLAY-WORKS"]);
	});
});

describe("step", () => {
	const order = ["a", "b", "c"];

	it("moves one at a time and stops at the ends", () => {
		expect(step(order, "a", 1)).toBe("b");
		expect(step(order, "c", 1)).toBe("c");
		expect(step(order, "b", -1)).toBe("a");
		expect(step(order, "a", -1)).toBe("a");
	});

	it("starts at the first going forward and at the last going back when nothing is current", () => {
		expect(step(order, undefined, 1)).toBe("a");
		expect(step(order, undefined, -1)).toBe("c");
		expect(step(order, "gone", 1)).toBe("a");
	});

	it("has nowhere to go with nothing shown", () => {
		expect(step([], undefined, 1)).toBeUndefined();
	});
});

describe("nextOpen", () => {
	const order = ["a", "b", "c", "d", "e"];
	const open = new Set(["b", "d"]);

	it("finds the next question waiting, skipping the others", () => {
		expect(nextOpen(order, open, "a", 1)).toBe("b");
		expect(nextOpen(order, open, "b", 1)).toBe("d");
		expect(nextOpen(order, open, "d", -1)).toBe("b");
	});

	it("goes round the end", () => {
		expect(nextOpen(order, open, "d", 1)).toBe("b");
		expect(nextOpen(order, open, "b", -1)).toBe("d");
	});

	it("starts at the first going forward and the last going back when nothing is current", () => {
		expect(nextOpen(order, open, undefined, 1)).toBe("b");
		expect(nextOpen(order, open, undefined, -1)).toBe("d");
	});

	it("moves on from a result that is not itself waiting", () => {
		expect(nextOpen(order, open, "c", 1)).toBe("d");
		expect(nextOpen(order, open, "c", -1)).toBe("b");
	});

	it("is undefined when nothing is waiting, or only the current one is", () => {
		expect(nextOpen(order, new Set(), "a", 1)).toBeUndefined();
		expect(nextOpen(order, new Set(["b"]), "b", 1)).toBeUndefined();
		expect(nextOpen([], open, undefined, 1)).toBeUndefined();
	});
});
