import type { Why } from "./fact.ts";
import type { RateLimit } from "./github.ts";
import type { Result, Status, Verdict } from "./outcome.ts";
import type { ProjectType } from "./project-type.ts";
import type { Submission } from "./submission.ts";

/** What a run of shipshape on one submission produced. The JSON output is this, as it is. */
export type Report = {
	schemaVersion: 1;
	tool: { name: "shipshape"; version: string };
	/** An ISO time. */
	generatedAt: string;
	submission: Submission;
	types: {
		chosen: ProjectType[];
		detected: ProjectType[];
		overridden: boolean;
		confidence: string;
	};
	/** Every version 1 rule that is decided by a check, in the order of the catalogue. */
	results: Result[];
	counts: Record<Status, number>;
	verdict: Verdict;
	/** Why the verdict is `undecided`, when it is. Empty otherwise. */
	open: OpenReason[];
	/** The rules the engine has no check for yet. Shrinks to empty as the checks are written. */
	notImplemented: string[];
	/** Rules that could not be decided here, with the reason (a browser limit, a rate limit, a missing page). */
	notChecked: { ruleId: string; why: Why }[];
	rateLimit?: RateLimit;
};

/** One reason why a verdict cannot be given yet. */
export type OpenReason =
	| { kind: "question"; ruleIds: string[] }
	| { kind: "unavailable"; ruleIds: string[] }
	| { kind: "not-implemented"; ruleIds: string[] }
	| { kind: "type-unknown" };
