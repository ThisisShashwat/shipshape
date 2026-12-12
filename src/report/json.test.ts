import { describe, expect, it } from "vitest";
import { projectTypes } from "../model/project-type.ts";
import { toJson } from "./json.ts";
import { reportOf, result } from "./test-report.ts";

const statuses = ["pass", "fail", "warn", "review", "na"];
const verdicts = ["ready", "needs-changes", "not-eligible", "undecided"];

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown) => typeof value === "string";
const isTextList = (value: unknown) =>
	Array.isArray(value) && value.every(isText);

/**
 * A hand-written check of the JSON report of `schemaVersion: 1`: what a program that reads it can
 * rely on. It returns the problems found, none for a report that fits.
 */
function shapeProblems(value: unknown): string[] {
	if (!isObject(value)) return ["the report is not an object"];
	const problems: string[] = [];
	const need = (ok: boolean, what: string) => {
		if (!ok) problems.push(what);
	};
	need(value.schemaVersion === 1, "schemaVersion is 1");
	need(
		isObject(value.tool) &&
			value.tool.name === "shipshape" &&
			isText(value.tool.version),
		"tool is { name: shipshape, version }",
	);
	need(
		isText(value.generatedAt) &&
			!Number.isNaN(Date.parse(value.generatedAt as string)),
		"generatedAt is a time",
	);
	need(
		isObject(value.submission) &&
			isText(value.submission.codeUrl) &&
			isText(value.submission.playableUrl),
		"submission has a codeUrl and a playableUrl",
	);
	need(
		isObject(value.types) &&
			Array.isArray(value.types.chosen) &&
			value.types.chosen.every((t) =>
				(projectTypes as readonly unknown[]).includes(t),
			) &&
			Array.isArray(value.types.detected) &&
			typeof value.types.overridden === "boolean" &&
			isText(value.types.confidence),
		"types lists chosen and detected project types",
	);
	need(verdicts.includes(value.verdict as string), "verdict is one of four");
	need(Array.isArray(value.results), "results is a list");
	for (const item of Array.isArray(value.results) ? value.results : []) {
		need(
			isObject(item) &&
				isText(item.ruleId) &&
				statuses.includes(item.status as string) &&
				isText(item.summary) &&
				Array.isArray(item.evidence) &&
				item.evidence.length > 0 &&
				item.evidence.every(
					(e) => isObject(e) && isText(e.label) && isText(e.value),
				),
			"every result has a rule id, a status, a summary and evidence that is not empty",
		);
	}
	need(
		isObject(value.counts) &&
			statuses.every(
				(status) => typeof value.counts?.[status as never] === "number",
			),
		"counts has a number for each status",
	);
	need(Array.isArray(value.open), "open is a list");
	need(isTextList(value.notImplemented), "notImplemented is a list of ids");
	need(
		Array.isArray(value.notChecked) &&
			value.notChecked.every(
				(n) => isObject(n) && isText(n.ruleId) && isObject(n.why),
			),
		"notChecked is a list of { ruleId, why }",
	);
	return problems;
}

describe("toJson", () => {
	const report = reportOf("needs-changes", [
		result("HIST-MULTI", "fail"),
		result("CODE-PUBLIC", "pass"),
		result("PLAY-REACHABLE", "review", {
			review: { kind: "unavailable", why: { reason: "timeout" } },
		}),
	]);

	it("is the report itself: parsing it gives the same data", () => {
		expect(JSON.parse(toJson(report))).toEqual(report);
	});

	it("is indented, ends with one newline and is the same text every time", () => {
		const text = toJson(report);
		expect(text.startsWith('{\n  "schemaVersion": 1,')).toBe(true);
		expect(text.endsWith("}\n")).toBe(true);
		expect(toJson(report)).toBe(text);
	});

	it("fits the shape of schemaVersion 1", () => {
		expect(shapeProblems(JSON.parse(toJson(report)))).toEqual([]);
	});

	it("fits the shape for every verdict, and when the report has a rate limit and open reasons", () => {
		for (const verdict of verdicts) {
			const given = reportOf(
				verdict as "ready",
				[result("CODE-PUBLIC", "pass")],
				{
					rateLimit: {
						limit: 60,
						remaining: 5,
						resetAt: "2026-12-12T13:00:00Z",
					},
					open: [{ kind: "type-unknown" }],
					notChecked: [
						{ ruleId: "PLAY-REACHABLE", why: { reason: "timeout" } },
					],
				},
			);
			expect(shapeProblems(JSON.parse(toJson(given)))).toEqual([]);
		}
	});
});

const firstResult = (report: Record<string, unknown>): object =>
	(report.results as object[])[0] ?? {};

describe("the shape check of the tests", () => {
	const good = () =>
		JSON.parse(toJson(reportOf("ready", [result("CODE-PUBLIC", "pass")])));

	it("accepts a good report", () => {
		expect(shapeProblems(good())).toEqual([]);
	});

	it.each([
		[
			"another schema version",
			(r: Record<string, unknown>) => {
				r.schemaVersion = 2;
			},
			"schemaVersion is 1",
		],
		[
			"a verdict of another name",
			(r: Record<string, unknown>) => {
				r.verdict = "maybe";
			},
			"verdict is one of four",
		],
		[
			"no results list",
			(r: Record<string, unknown>) => {
				delete r.results;
			},
			"results is a list",
		],
		[
			"a result with no evidence",
			(r: Record<string, unknown>) => {
				Object.assign(firstResult(r), { evidence: [] });
			},
			"every result has a rule id, a status, a summary and evidence that is not empty",
		],
		[
			"a status of another name",
			(r: Record<string, unknown>) => {
				Object.assign(firstResult(r), { status: "great" });
			},
			"every result has a rule id, a status, a summary and evidence that is not empty",
		],
		[
			"a missing count",
			(r: Record<string, unknown>) => {
				delete (r.counts as Record<string, unknown>).fail;
			},
			"counts has a number for each status",
		],
		[
			"an unknown project type",
			(r: Record<string, unknown>) => {
				(r.types as { chosen: string[] }).chosen = ["spaceship"];
			},
			"types lists chosen and detected project types",
		],
		[
			"a time that is not a time",
			(r: Record<string, unknown>) => {
				r.generatedAt = "yesterday";
			},
			"generatedAt is a time",
		],
	])("finds %s", (_what, damage, problem) => {
		const report = good();
		damage(report);
		expect(shapeProblems(report)).toContain(problem);
	});

	it("finds a report that is not an object", () => {
		expect(shapeProblems([])).toEqual(["the report is not an object"]);
		expect(shapeProblems(null)).toEqual(["the report is not an object"]);
	});
});
