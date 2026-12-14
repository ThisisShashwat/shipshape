import type { Source, Why } from "./fact.ts";

/** One observation behind a result: something a person who was not involved can follow and check. */
export type Evidence = {
	label: string;
	value: string;
	url?: string;
	source?: Source;
};

/** What a check found. A check never knows its rule's level; the engine turns this into a Status. */
export type Outcome =
	| {
			kind: "met" | "notMet" | "borderline";
			summary: string;
			evidence: Evidence[];
	  }
	| { kind: "needsPerson"; summary: string; evidence: Evidence[] }
	| { kind: "unavailable"; why: Why; summary: string; evidence: Evidence[] }
	| { kind: "notApplicable"; summary: string };

/**
 * The status of one rule for one project. `review` means a person must look: an assisted question is
 * open, or this environment could not read what the rule needs.
 */
export type Status = "pass" | "fail" | "warn" | "review" | "na";

/** A person's answer to an assisted question. "yes" always means the rule is met. */
export type Answer = "yes" | "no" | "unsure" | "na";

export type Result = {
	ruleId: string;
	status: Status;
	/** What was found, in plain words. */
	summary: string;
	/** Never empty. */
	evidence: Evidence[];
	/** Shown for fail and warn, and for a program rule's question about a file under another name. */
	fix?: string;
	review?: { kind: "question" | "unavailable"; why?: Why };
	answer?: Answer;
	/**
	 * The question a person is asked about a result whose rule has none in the catalogue: the one a
	 * program rule's candidate raised, or one made from the rule's title when a rule that looks for
	 * English words met a README in another language. Set whenever one was raised (also once a person
	 * has answered, so the answer can be changed); the answer is kept under the rule's id.
	 */
	asks?: string;
};

/**
 * The overall verdict. `undecided` is shipshape's own extra state: no required rule failed, but at
 * least one could not be decided yet. It is never shown as a pass.
 */
export type Verdict = "ready" | "needs-changes" | "not-eligible" | "undecided";
