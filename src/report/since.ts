import { verdictText } from "../catalogue/verdict-text.ts";
import { utcTime } from "../catalogue/why-text.ts";
import type { Status, Verdict } from "../model/outcome.ts";
import type { Snapshot } from "./snapshot.ts";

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

/** What the comparison says, in pieces, for the command line and the page to set out each their own way. */
export type SinceParts = {
	/** When the earlier check was, as `2026-12-14 14:02 UTC`. */
	when: string;
	/** How the verdict moved: "the verdict is still Ready", "the verdict was Needs changes and is now Ready". */
	verdict: string;
	/** One sentence for each kind of change that happened. */
	changes: string[];
	/** How many rules are the same, in words. */
	same: string;
};

export function sinceParts(since: Since): SinceParts {
	const { verdict } = since;
	const label = (one: Verdict) => verdictText[one].label;
	return {
		when: utcTime(since.at),
		verdict:
			verdict.was === verdict.now
				? `the verdict is still ${label(verdict.now)}`
				: `the verdict was ${label(verdict.was)} and is now ${label(verdict.now)}`,
		changes: [
			since.fixed.length > 0
				? `${rules(since.fixed.length)} now pass${since.fixed.length === 1 ? "es" : ""}: ${idList(since.fixed)}`
				: "",
			since.worse.length > 0
				? `${rules(since.worse.length)} now ${since.worse.length === 1 ? "fails or warns" : "fail or warn"}: ${idList(since.worse)}`
				: "",
			since.changed.length > 0
				? `${rules(since.changed.length)} changed in another way: ${idList(since.changed)}`
				: "",
		].filter((line) => line !== ""),
		same: `${since.same} unchanged`,
	};
}

/** The comparison in words, for the top of a report on the command line: what now passes, what now fails, and how many rules did not change. */
export function sinceText(since: Since): string {
	const { when, verdict, changes, same } = sinceParts(since);
	const head = `Since the check of ${when}: ${verdict}`;
	if (changes.length === 0) {
		return `${head}, and none of the ${rules(since.same)} compared changed.\n`;
	}
	return `${head}.\n${[...changes, same].map((line) => `  ${line}`).join("\n")}.\n`;
}
