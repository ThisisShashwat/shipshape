import { describe, expect, it } from "vitest";
import { snapshotOf } from "./snapshot.ts";
import { reportOf, result } from "./test-report.ts";

// Synthetic: the report is made by hand.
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
