import type { Result } from "../model/outcome.ts";

/** The status of a result in words. The report never shows a status by a symbol or a colour alone. */
export function statusLabel(result: Result): string {
	switch (result.status) {
		case "pass":
			return "Pass";
		case "fail":
			return "Fail";
		case "warn":
			return "Warning";
		case "na":
			return "Not applicable";
		case "review":
			return result.review?.kind === "unavailable"
				? "Could not be read"
				: "Needs a person";
	}
}

const attention: Record<Result["status"], number> = {
	fail: 0,
	warn: 1,
	review: 2,
	pass: 3,
	na: 4,
};

/** Results with what needs attention first: failures, warnings, open questions and unreadable ones, then passes. The order within a status is kept. */
export function byAttention(results: readonly Result[]): Result[] {
	return results
		.map((result, index) => ({ result, index }))
		.sort(
			(a, b) =>
				attention[a.result.status] - attention[b.result.status] ||
				a.index - b.index,
		)
		.map(({ result }) => result);
}

export type Tally = {
	failed: number;
	warnings: number;
	/** An assisted question waits for an answer, or a rule needs a person for another reason. */
	waiting: number;
	/** This environment could not read what the rule needs. */
	unreadable: number;
	passed: number;
	notApplicable: number;
};

export function tally(results: readonly Result[]): Tally {
	const count = (match: (result: Result) => boolean) =>
		results.filter(match).length;
	const unavailable = (result: Result) =>
		result.status === "review" && result.review?.kind === "unavailable";
	return {
		failed: count((r) => r.status === "fail"),
		warnings: count((r) => r.status === "warn"),
		waiting: count((r) => r.status === "review" && !unavailable(r)),
		unreadable: count(unavailable),
		passed: count((r) => r.status === "pass"),
		notApplicable: count((r) => r.status === "na"),
	};
}

/** The tally as one sentence: `1 failed, 2 warnings, 3 waiting for a person, 0 could not be read, 40 passed, 52 not applicable`. */
export function tallyLine(counts: Tally): string {
	const warnings = counts.warnings === 1 ? "warning" : "warnings";
	return [
		`${counts.failed} failed`,
		`${counts.warnings} ${warnings}`,
		`${counts.waiting} waiting for a person`,
		`${counts.unreadable} could not be read`,
		`${counts.passed} passed`,
		`${counts.notApplicable} not applicable`,
	].join(", ");
}
