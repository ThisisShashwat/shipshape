import { describe, expect, it } from "vitest";
import { allExcept, appliesToTypes } from "../catalogue/applies.ts";
import { rules } from "../catalogue/index.ts";
import type { Check } from "../checks/context.ts";
import { loadChecks } from "../checks/registry.ts";
import { factsOf, fixedNow } from "../checks/test-facts.ts";
import type { Outcome } from "../model/outcome.ts";
import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { RuleMeta } from "../model/rule.ts";
import { run, runRules } from "./run.ts";

const checks = await loadChecks(projectTypes);

// The rules and checks below are synthetic: made up to reach each branch of the engine.
function ruleOf(id: string, more: Partial<RuleMeta> = {}): RuleMeta {
	return {
		id,
		title: `Rule ${id}`,
		area: "fields",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [],
		fix: `How to fix ${id}, written for a person who made the project.`,
		...more,
	};
}

const found = [{ label: "Found", value: "something" }];
const met: Outcome = { kind: "met", summary: "fine", evidence: found };
const notMet: Outcome = { kind: "notMet", summary: "wrong", evidence: found };
const asks: Outcome = { kind: "needsPerson", summary: "ask", evidence: found };

const returns =
	(outcome: Outcome): Check =>
	() =>
		outcome;

function runOne(
	rule: RuleMeta,
	check: Check | undefined,
	types: ProjectType[] = ["cli"],
	answers: Record<string, "yes" | "no" | "unsure" | "na"> = {},
) {
	const checks = new Map(check ? [[rule.id, check]] : []);
	const facts = factsOf({
		types: {
			detected: types,
			chosen: types,
			overridden: false,
			signals: [],
			confidence: "high",
		},
	});
	return runRules({ rules: [rule], checks }, facts, answers, fixedNow);
}

describe("run: which rules give a result", () => {
	it("gives a result per rule in catalogue order, calling each check with the facts and the clock", () => {
		const seen: unknown[] = [];
		const spy: Check = (context) => {
			seen.push(context);
			return met;
		};
		const facts = factsOf();
		const output = runRules(
			{
				rules: [ruleOf("A-ONE"), ruleOf("B-TWO")],
				checks: new Map([
					["A-ONE", spy],
					["B-TWO", spy],
				]),
			},
			facts,
			{},
			fixedNow,
		);
		expect(output.results.map((result) => result.ruleId)).toEqual([
			"A-ONE",
			"B-TWO",
		]);
		expect(seen).toEqual([
			{ facts, now: fixedNow },
			{ facts, now: fixedNow },
		]);
	});

	it("a rule written for other types is `na` with the reason, and its check is not called", () => {
		const output = runOne(ruleOf("HW-ONE", { appliesTo: ["hardware"] }), () => {
			throw new Error("must not run");
		});
		expect(output.results).toEqual([
			{
				ruleId: "HW-ONE",
				status: "na",
				summary: "This rule is for projects of type hardware.",
				evidence: [{ label: "Project type", value: "cli" }],
			},
		]);
	});

	it("says a rule for most types by what it leaves out", () => {
		const output = runOne(
			ruleOf("BIG-ONE", { appliesTo: allExcept("contribution", "hardware") }),
			returns(met),
			["contribution"],
		);
		expect(output.results[0]?.summary).toBe(
			"This rule is for projects of every type except contribution and hardware.",
		);
	});

	it("with no known type, only the all and software rules run", () => {
		const software = ruleOf("SW-ONE", { appliesTo: "software" });
		const narrow = ruleOf("CLI-ONE", { appliesTo: ["cli"] });
		const output = runRules(
			{
				rules: [software, narrow],
				checks: new Map([
					["SW-ONE", returns(met)],
					["CLI-ONE", returns(met)],
				]),
			},
			factsOf(),
			{},
			fixedNow,
		);
		expect(output.results.map((r) => [r.ruleId, r.status])).toEqual([
			["SW-ONE", "pass"],
			["CLI-ONE", "na"],
		]);
		expect(output.results[1]?.evidence).toEqual([
			{ label: "Project type", value: "not known yet" },
		]);
	});

	it("a rule that applies and has no check has no result and is listed; one that does not apply is not applicable and is not listed", () => {
		const output = runRules(
			{
				rules: [
					ruleOf("NO-CHECK"),
					ruleOf("HW-NO-CHECK", { appliesTo: ["hardware"] }),
				],
				checks: new Map(),
			},
			factsOf(),
			{},
			fixedNow,
		);
		expect(output.notImplemented).toEqual(["NO-CHECK"]);
		expect(output.results.map((r) => [r.ruleId, r.status])).toEqual([
			["HW-NO-CHECK", "na"],
		]);
	});

	it("leaves out version 2 rules and the rules the engine and the report decide, from the results and from notImplemented", () => {
		const output = runRules(
			{
				rules: [
					ruleOf("LATER", { milestone: 2 }),
					ruleOf("VERDICT-X", { implementedBy: "engine" }),
					ruleOf("REPORT-X", { implementedBy: "report" }),
				],
				checks: new Map(),
			},
			factsOf(),
			{},
			fixedNow,
		);
		expect(output).toEqual({ results: [], notImplemented: [] });
	});
});

describe("run: outcomes become results", () => {
	it("a required rule that is not met fails and carries its fix", () => {
		const [result] = runOne(ruleOf("R-ONE"), returns(notMet)).results;
		expect(result).toMatchObject({
			status: "fail",
			summary: "wrong",
			fix: "How to fix R-ONE, written for a person who made the project.",
		});
	});

	it("a recommended rule that is not met warns and carries its fix", () => {
		const [result] = runOne(
			ruleOf("R-TWO", { level: "recommended" }),
			returns(notMet),
		).results;
		expect(result?.status).toBe("warn");
		expect(result?.fix).toContain("How to fix R-TWO");
	});

	it("a pass has no fix and no review", () => {
		const [result] = runOne(ruleOf("R-THREE"), returns(met)).results;
		expect(result).toEqual({
			ruleId: "R-THREE",
			status: "pass",
			summary: "fine",
			evidence: found,
		});
	});

	it("an open question is a review of kind question", () => {
		const [result] = runOne(
			ruleOf("A-ONE", { mode: "assisted" }),
			returns(asks),
		).results;
		expect(result).toMatchObject({
			status: "review",
			review: { kind: "question" },
		});
	});

	it("something that could not be read is a review of kind unavailable, with the reason", () => {
		const [result] = runOne(
			ruleOf("R-FOUR"),
			returns({
				kind: "unavailable",
				why: { reason: "browser-cors" },
				summary: "cannot read",
				evidence: found,
			}),
		).results;
		expect(result).toMatchObject({
			status: "review",
			review: { kind: "unavailable", why: { reason: "browser-cors" } },
		});
	});

	it("a check that says not applicable gives `na` with its summary as the evidence", () => {
		const [result] = runOne(
			ruleOf("R-FIVE"),
			returns({ kind: "notApplicable", summary: "no such file expected" }),
		).results;
		expect(result).toMatchObject({
			status: "na",
			evidence: [{ label: "Found", value: "no such file expected" }],
		});
	});

	it("a check that gives no evidence still gets some: the summary", () => {
		const [result] = runOne(
			ruleOf("R-SIX"),
			returns({ kind: "met", summary: "fine", evidence: [] }),
		).results;
		expect(result?.evidence).toEqual([{ label: "Found", value: "fine" }]);
	});
});

describe("run: the answers of a person", () => {
	const assisted = ruleOf("A-TWO", { mode: "assisted" });

	it("yes passes, and the answer is kept with the result and in its evidence", () => {
		const [result] = runOne(assisted, returns(asks), ["cli"], {
			"A-TWO": "yes",
		}).results;
		expect(result).toMatchObject({ status: "pass", answer: "yes" });
		expect(result?.evidence).toEqual([
			...found,
			{ label: "Answer", value: "yes" },
		]);
		expect(result?.review).toBeUndefined();
	});

	it("no fails a required rule and carries the fix", () => {
		const [result] = runOne(assisted, returns(asks), ["cli"], {
			"A-TWO": "no",
		}).results;
		expect(result).toMatchObject({ status: "fail", answer: "no" });
		expect(result?.fix).toContain("How to fix A-TWO");
	});

	it("unsure leaves the question open and remembers the answer", () => {
		const [result] = runOne(assisted, returns(asks), ["cli"], {
			"A-TWO": "unsure",
		}).results;
		expect(result).toMatchObject({
			status: "review",
			answer: "unsure",
			review: { kind: "question" },
		});
	});

	it("na takes the rule out", () => {
		const [result] = runOne(assisted, returns(asks), ["cli"], {
			"A-TWO": "na",
		}).results;
		expect(result?.status).toBe("na");
	});

	it("an answer does not override a failure the data found, and is not recorded", () => {
		const [result] = runOne(assisted, returns(notMet), ["cli"], {
			"A-TWO": "yes",
		}).results;
		expect(result?.status).toBe("fail");
		expect(result?.answer).toBeUndefined();
		expect(result?.evidence).toEqual(found);
	});

	it("an answer to an automated rule, or to a rule that does not apply, is ignored", () => {
		const automated = runOne(ruleOf("R-SEVEN"), returns(notMet), ["cli"], {
			"R-SEVEN": "yes",
		}).results[0];
		expect(automated?.status).toBe("fail");
		const elsewhere = runOne(
			ruleOf("HW-TWO", { mode: "assisted", appliesTo: ["hardware"] }),
			returns(asks),
			["cli"],
			{ "HW-TWO": "yes" },
		).results[0];
		expect(elsewhere?.status).toBe("na");
	});
});

describe("run on the real catalogue", () => {
	it("decides the field rules, and every other version 1 rule is either implemented or listed", () => {
		const output = run(factsOf(), {}, fixedNow);
		const decided = output.results.map((result) => result.ruleId);
		for (const id of [
			"FIELD-CODE-URL",
			"FIELD-PLAY-URL",
			"FIELD-SHOT",
			"FIELD-DESC",
		]) {
			expect(decided).toContain(id);
			expect(output.notImplemented).not.toContain(id);
		}
		const versionOne = rules.filter(
			(rule) =>
				rule.milestone === undefined && rule.implementedBy === undefined,
		);
		const implemented = versionOne.filter((rule) => checks.has(rule.id));
		expect(output.notImplemented).toHaveLength(
			versionOne.length - implemented.length,
		);
		const withoutResult = versionOne.filter(
			(rule) => !checks.has(rule.id) && appliesToTypes(rule.appliesTo, []),
		);
		expect(output.results).toHaveLength(
			versionOne.length - withoutResult.length,
		);
	});

	it("every result of the real catalogue has evidence", () => {
		const output = run(
			factsOf({
				submission: { codeUrl: "", playableUrl: "", description: "" },
			}),
			{},
			fixedNow,
		);
		for (const result of output.results) {
			expect(result.evidence.length, result.ruleId).toBeGreaterThan(0);
		}
	});
});
