import { describe, expect, it } from "vitest";
import type { RowSummary } from "../report/batch-summary.ts";
import {
	type BatchState,
	isStateOf,
	parseState,
	stateFileName,
	stateText,
} from "./batch-state.ts";

// Synthetic state: hand-made.
const row = (n: number): RowSummary => ({
	row: n,
	codeUrl: `https://github.com/a/r${n}`,
	verdict: "undecided",
	counts: {
		failed: 0,
		warnings: 1,
		waiting: 2,
		unreadable: 3,
		passed: 4,
		notApplicable: 5,
	},
});

const state: BatchState = {
	schemaVersion: 1,
	codeUrls: ["https://github.com/a/r1", "https://github.com/a/r2"],
	done: [row(1)],
};

describe("the batch state", () => {
	it("is written as indented JSON with a newline, and read back whole", () => {
		const text = stateText(state);
		expect(text.endsWith("}\n")).toBe(true);
		expect(parseState(text)).toEqual({ state });
	});

	it("is called batch-state.json", () => {
		expect(stateFileName).toBe("batch-state.json");
	});

	it("holds nothing but the Code URLs and the summaries of the rows", () => {
		expect(Object.keys(JSON.parse(stateText(state))).sort()).toEqual([
			"codeUrls",
			"done",
			"schemaVersion",
		]);
	});
});

describe("parseState: what is not a state of ours", () => {
	it("says when it is not JSON", () => {
		expect(parseState("{")).toEqual({
			message: "batch-state.json is not valid JSON.",
		});
	});

	it.each([
		["a list", "[]"],
		["null", "null"],
		["another version", JSON.stringify({ ...state, schemaVersion: 2 })],
		["no Code URLs", JSON.stringify({ ...state, codeUrls: undefined })],
		[
			"a Code URL that is not text",
			JSON.stringify({ ...state, codeUrls: [1] }),
		],
		["no rows done", JSON.stringify({ ...state, done: "none" })],
		[
			"a verdict of another name",
			JSON.stringify({ ...state, done: [{ ...row(1), verdict: "maybe" }] }),
		],
		[
			"a count that is missing",
			JSON.stringify({
				...state,
				done: [{ ...row(1), counts: { failed: 0 } }],
			}),
		],
		[
			"a row that is not a whole number",
			JSON.stringify({ ...state, done: [{ ...row(1), row: 1.5 }] }),
		],
	])("says it is not one shipshape wrote: %s", (_what, text) => {
		expect(parseState(text)).toEqual({
			message: "batch-state.json is not one that shipshape wrote.",
		});
	});
});

describe("isStateOf", () => {
	it("is true for the same Code URLs in the same order", () => {
		expect(isStateOf(state, state.codeUrls)).toBe(true);
	});

	it.each([
		[["https://github.com/a/r2", "https://github.com/a/r1"]],
		[["https://github.com/a/r1"]],
		[
			[
				...["https://github.com/a/r1", "https://github.com/a/r2"],
				"https://github.com/a/r3",
			],
		],
		[["https://github.com/a/r1", "https://github.com/a/other"]],
		[[]],
	])("is false for %j", (codeUrls) => {
		expect(isStateOf(state, codeUrls)).toBe(false);
	});
});
