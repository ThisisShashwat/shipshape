import { describe, expect, it } from "vitest";
import type { Status, Verdict } from "../model/outcome.ts";
import {
	compareChecks,
	type Since,
	type Snapshot,
	sinceText,
	snapshotOf,
} from "./since.ts";
import { reportOf, result } from "./test-report.ts";

// Synthetic: the reports and snapshots are made by hand.
const snapshot = (
	verdict: Verdict,
	statuses: Record<string, Status>,
	at = "2026-12-14T14:02:00.000Z",
): Snapshot => ({ at, verdict, statuses });

describe("snapshotOf", () => {
	it("keeps the time, the verdict and the status of every rule, a program's too", () => {
		const report = reportOf(
			"needs-changes",
			[result("README-SETUP", "fail"), result("LIC-PRESENT", "pass")],
			{
				program: {
					id: "p",
					name: "P",
					page: "https://example.test/p",
					readOn: "2026-12-12",
					results: [
						{
							...result("PROG-P-1", "warn"),
							title: "A rule",
							level: "recommended",
							says: "A sentence.",
						},
					],
					counts: { pass: 0, fail: 0, warn: 1, review: 0, na: 0 },
				},
			},
		);
		expect(snapshotOf(report)).toEqual({
			at: "2026-12-12T12:00:00.000Z",
			verdict: "needs-changes",
			statuses: {
				"README-SETUP": "fail",
				"LIC-PRESENT": "pass",
				"PROG-P-1": "warn",
			},
		});
	});
});

describe("compareChecks", () => {
	const was = snapshot("needs-changes", {
		A: "fail",
		B: "warn",
		C: "pass",
		D: "review",
		E: "na",
		F: "pass",
		G: "fail",
		H: "review",
	});
	const now = snapshot(
		"ready",
		{
			A: "pass",
			B: "pass",
			C: "fail",
			D: "warn",
			E: "fail",
			F: "pass",
			G: "review",
			H: "pass",
		},
		"2026-12-14T15:30:00.000Z",
	);

	it("sorts the rules into fixed, worse, changed and the same", () => {
		expect(compareChecks(was, now)).toEqual({
			at: "2026-12-14T14:02:00.000Z",
			verdict: { was: "needs-changes", now: "ready" },
			fixed: ["A", "B"],
			worse: ["C", "D", "E"],
			changed: ["G", "H"],
			same: 1,
		});
	});

	it("compares only the rules both checks have", () => {
		const since = compareChecks(
			snapshot("ready", { A: "pass", OLD: "fail" }),
			snapshot("ready", { A: "pass", NEW: "fail", PROG: "fail" }),
		);
		expect(since).toMatchObject({ fixed: [], worse: [], changed: [], same: 1 });
	});

	it("is not confused by a rule id that is also a property of every object", () => {
		// Own properties made with `fromEntries`, as a parsed report's are.
		const only = (id: string, status: Status): Record<string, Status> =>
			Object.fromEntries([[id, status]]);
		const since = compareChecks(
			snapshot("ready", only("__proto__", "fail")),
			snapshot("ready", only("__proto__", "pass")),
		);
		expect(since.fixed).toEqual(["__proto__"]);
		expect(
			compareChecks(
				snapshot("ready", {}),
				snapshot("ready", only("constructor", "fail")),
			),
		).toMatchObject({ worse: [], same: 0 });
	});
});

describe("sinceText", () => {
	const base: Since = {
		at: "2026-12-14T14:02:00.000Z",
		verdict: { was: "needs-changes", now: "ready" },
		fixed: [],
		worse: [],
		changed: [],
		same: 140,
	};

	it("says when the earlier check was, how the verdict moved and what changed", () => {
		expect(
			sinceText({
				...base,
				fixed: ["README-SETUP", "README-RUN", "HW-BOM"],
				worse: ["LIC-PRESENT"],
				changed: ["PLAY-WORKS", "HIST-STORY"],
			}),
		).toBe(
			[
				"Since the check of 2026-12-14 14:02 UTC: the verdict was Needs changes and is now Ready.",
				"  3 rules now pass: README-SETUP, README-RUN, HW-BOM",
				"  1 rule now fails or warns: LIC-PRESENT",
				"  2 rules changed in another way: PLAY-WORKS, HIST-STORY",
				"  140 unchanged.",
				"",
			].join("\n"),
		);
	});

	it("uses the singular for one rule, and says nothing for a kind of change that did not happen", () => {
		const text = sinceText({ ...base, fixed: ["README-SETUP"] });
		expect(text).toContain("1 rule now passes: README-SETUP");
		expect(text).not.toContain("fail or warn");
		expect(text).not.toContain("another way");
	});

	it("says so when nothing changed, and that the verdict is the same", () => {
		expect(
			sinceText({ ...base, verdict: { was: "ready", now: "ready" } }),
		).toBe(
			"Since the check of 2026-12-14 14:02 UTC: the verdict is still Ready, and none of the 140 rules compared changed.\n",
		);
	});

	it("lists the first ten rules and counts the others", () => {
		const fixed = Array.from({ length: 13 }, (_, at) => `R-${at + 1}`);
		const line = sinceText({ ...base, fixed })
			.split("\n")
			.find((text) => text.includes("now pass"));
		expect(line).toBe(
			"  13 rules now pass: R-1, R-2, R-3, R-4, R-5, R-6, R-7, R-8, R-9, R-10 and 3 more",
		);
	});
});
