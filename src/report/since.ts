import { verdictText } from "../catalogue/verdict-text.ts";
import { utcTime } from "../catalogue/why-text.ts";
import type { Status, Verdict } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import { everyResult } from "./rule-info.ts";

/** What is kept of a check to compare a later one with: when it was made, its verdict and the status of every rule. */
export type Snapshot = {
	/** An ISO time. */
	at: string;
	verdict: Verdict;
	statuses: Record<string, Status>;
};

export function snapshotOf(report: Report): Snapshot {
	return {
		at: report.generatedAt,
		verdict: report.verdict,
		statuses: Object.fromEntries(
			everyResult(report).map((result) => [result.ruleId, result.status]),
		),
	};
}

/** What changed between two checks of one project, by rule. Only rules both checks have are compared: a program's rules, or a rule a newer release added, are in one of them only. */
export type Since = {
	at: string;
	verdict: { was: Verdict; now: Verdict };
	/** Failed or warned before, passes now. */
	fixed: string[];
	/** Passed, waited for a person or did not apply before, fails or warns now. */
	worse: string[];
	/** Changed in any other way (an answer given, a rule that now applies). */
	changed: string[];
	/** The rules that came out the same. */
	same: number;
};

const isBad = (status: Status) => status === "fail" || status === "warn";

export function compareChecks(was: Snapshot, now: Snapshot): Since {
	const since: Since = {
		at: was.at,
		verdict: { was: was.verdict, now: now.verdict },
		fixed: [],
		worse: [],
		changed: [],
		same: 0,
	};
	for (const [ruleId, after] of Object.entries(now.statuses)) {
		const before = Object.hasOwn(was.statuses, ruleId)
			? was.statuses[ruleId]
			: undefined;
		if (before === undefined) continue;
		if (before === after) since.same += 1;
		else if (isBad(before) && after === "pass") since.fixed.push(ruleId);
		else if (!isBad(before) && isBad(after)) since.worse.push(ruleId);
		else since.changed.push(ruleId);
	}
	return since;
}

const shown = 10;

function idList(ids: readonly string[]): string {
	const more = ids.length - shown;
	return `${ids.slice(0, shown).join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
}

const rules = (count: number) => `${count} ${count === 1 ? "rule" : "rules"}`;

function verdictLine({ verdict }: Since): string {
	const label = (one: Verdict) => verdictText[one].label;
	return verdict.was === verdict.now
		? `the verdict is still ${label(verdict.now)}`
		: `the verdict was ${label(verdict.was)} and is now ${label(verdict.now)}`;
}

/** The comparison in words, for the top of a report: what now passes, what now fails, and how many rules did not change. */
export function sinceText(since: Since): string {
	const head = `Since the check of ${utcTime(since.at)}: ${verdictLine(since)}`;
	const lines = [
		since.fixed.length > 0
			? `${rules(since.fixed.length)} now pass${since.fixed.length === 1 ? "es" : ""}: ${idList(since.fixed)}`
			: "",
		since.worse.length > 0
			? `${rules(since.worse.length)} now ${since.worse.length === 1 ? "fails or warns" : "fail or warn"}: ${idList(since.worse)}`
			: "",
		since.changed.length > 0
			? `${rules(since.changed.length)} changed in another way: ${idList(since.changed)}`
			: "",
	].filter((line) => line !== "");
	if (lines.length === 0) {
		return `${head}, and none of the ${rules(since.same)} compared changed.\n`;
	}
	return `${head}.\n${lines.map((line) => `  ${line}`).join("\n")}\n  ${since.same} unchanged.\n`;
}
