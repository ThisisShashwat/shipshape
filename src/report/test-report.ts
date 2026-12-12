import type { Result, Status, Verdict } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";

// Hand-made reports for the tests of the writers: synthetic, never presented as recorded.

export const generatedAt = "2026-12-12T12:00:00.000Z";

/** A result with a summary, one piece of evidence and, for a failure or a warning, a fix. */
export function result(
	ruleId: string,
	status: Status,
	more: Partial<Result> = {},
): Result {
	return {
		ruleId,
		status,
		summary: `Found for ${ruleId}.`,
		evidence: [{ label: "Found", value: `value of ${ruleId}` }],
		...(status === "fail" || status === "warn"
			? { fix: `Fix for ${ruleId}.` }
			: {}),
		...(status === "review" ? { review: { kind: "question" as const } } : {}),
		...more,
	};
}

function countsOf(results: readonly Result[]): Report["counts"] {
	const counts: Report["counts"] = {
		pass: 0,
		fail: 0,
		warn: 0,
		review: 0,
		na: 0,
	};
	for (const { status } of results) counts[status] += 1;
	return counts;
}

export function reportOf(
	verdict: Verdict,
	results: readonly Result[],
	more: Partial<Report> = {},
): Report {
	return {
		schemaVersion: 1,
		tool: { name: "shipshape", version: "1.2.3" },
		generatedAt,
		submission: {
			codeUrl: "https://github.com/someone/project",
			playableUrl: "https://project.example.test/",
			screenshotUrl: "https://project.example.test/shot.png",
			description: "A small project.",
		},
		types: {
			chosen: ["web-app"],
			detected: ["web-app"],
			overridden: false,
			confidence: "high",
		},
		results: [...results],
		counts: countsOf(results),
		verdict,
		open: [],
		notImplemented: [],
		notChecked: [],
		...more,
	};
}

/**
 * Words about hours, wages or prizes. Time records and money are out of scope, so no report and no
 * comment says anything of the kind.
 */
export const timeOrMoneyWords =
	/\bhours?\b|\bhourly\b|payouts?|prizes?|\bdollars?\b|\$\s?\d|\bUSD\b|\bwages?\b|\bstipends?\b/i;
