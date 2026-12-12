import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import { notEligibleRuleIds } from "../catalogue/verdict-rules.ts";
import type { Result, Status } from "../model/outcome.ts";
import { decideVerdict } from "./verdict.ts";

// Synthetic results on real rule ids, so that each rule's level is the catalogue's.
const required = "CODE-PUBLIC";
const otherRequired = "README-PRESENT";
const recommended = "LIC-PRESENT";

function result(
	ruleId: string,
	status: Status,
	review?: Result["review"],
): Result {
	return {
		ruleId,
		status,
		summary: "s",
		evidence: [{ label: "l", value: "v" }],
		...(review ? { review } : {}),
	};
}

const decide = (results: Result[], more = {}) =>
	decideVerdict({ results, notImplemented: [], typeKnown: true, ...more });

describe("the rules used in these tests", () => {
	it("are required or recommended as the tests assume", () => {
		expect(ruleById.get(required)?.level).toBe("required");
		expect(ruleById.get(otherRequired)?.level).toBe("required");
		expect(ruleById.get(recommended)?.level).toBe("recommended");
	});
});

describe("decideVerdict", () => {
	it("is ready when every rule passes, warns or does not apply", () => {
		expect(
			decide([
				result(required, "pass"),
				result(otherRequired, "warn"),
				result(recommended, "warn"),
				result("HW-BOM", "na"),
			]),
		).toEqual({ verdict: "ready", open: [] });
	});

	it("is ready with no results at all, when nothing else is open", () => {
		expect(decide([])).toEqual({ verdict: "ready", open: [] });
	});

	it("needs changes when a required rule failed", () => {
		expect(
			decide([result(required, "fail"), result(recommended, "pass")]),
		).toEqual({ verdict: "needs-changes", open: [] });
	});

	it.each(notEligibleRuleIds)("is not eligible when %s fails", (id) => {
		expect(decide([result(id, "fail")])).toEqual({
			verdict: "not-eligible",
			open: [],
		});
	});

	it("not eligible beats needs changes, and needs changes beats undecided", () => {
		expect(
			decide([result(required, "fail"), result("ELIG-FORMAT", "fail")]).verdict,
		).toBe("not-eligible");
		expect(
			decide(
				[
					result(required, "fail"),
					result(otherRequired, "review", { kind: "question" }),
				],
				{ notImplemented: ["X-ONE"], typeKnown: false },
			),
		).toEqual({ verdict: "needs-changes", open: [] });
	});

	it("a rule that is not one of the not-eligible rules does not end a project by failing", () => {
		expect(
			decide([result("ELIG-FORMAT", "pass"), result(required, "fail")]).verdict,
		).toBe("needs-changes");
	});

	it("is undecided while a required question is open, and names it", () => {
		expect(
			decide([
				result(required, "pass"),
				result(otherRequired, "review", { kind: "question" }),
			]),
		).toEqual({
			verdict: "undecided",
			open: [{ kind: "question", ruleIds: [otherRequired] }],
		});
	});

	it("is undecided when a required rule could not be read, and names it", () => {
		const why = { reason: "browser-cors" } as const;
		expect(
			decide([result(required, "review", { kind: "unavailable", why })]),
		).toEqual({
			verdict: "undecided",
			open: [{ kind: "unavailable", ruleIds: [required] }],
		});
	});

	it("an open question or an unreadable fact on a recommended rule does not hold the verdict", () => {
		expect(
			decide([
				result(required, "pass"),
				result(recommended, "review", { kind: "question" }),
			]).verdict,
		).toBe("ready");
	});

	it("is undecided while rules have no check, and lists them", () => {
		expect(
			decide([result(required, "pass")], {
				notImplemented: ["A-ONE", "B-TWO"],
			}),
		).toEqual({
			verdict: "undecided",
			open: [{ kind: "not-implemented", ruleIds: ["A-ONE", "B-TWO"] }],
		});
	});

	it("is undecided while the project's type is not known", () => {
		expect(decide([result(required, "pass")], { typeKnown: false })).toEqual({
			verdict: "undecided",
			open: [{ kind: "type-unknown" }],
		});
	});

	it("gives every reason at once, questions first", () => {
		const why = { reason: "timeout" } as const;
		const outcome = decide(
			[
				result(required, "review", { kind: "unavailable", why }),
				result(otherRequired, "review", { kind: "question" }),
			],
			{ notImplemented: ["A-ONE"], typeKnown: false },
		);
		expect(outcome.open.map((reason) => reason.kind)).toEqual([
			"question",
			"unavailable",
			"not-implemented",
			"type-unknown",
		]);
	});
});

describe("notEligibleRuleIds", () => {
	it("names only rules that exist and are required", () => {
		for (const id of notEligibleRuleIds) {
			expect(ruleById.get(id)?.level, id).toBe("required");
		}
	});
});
