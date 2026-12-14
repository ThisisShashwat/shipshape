import type { Why } from "./fact.ts";
import type { RateLimit } from "./github.ts";
import type { Result, Status, Verdict } from "./outcome.ts";
import type { ProjectType } from "./project-type.ts";
import type { Level } from "./rule.ts";
import type { Submission } from "./submission.ts";

/** The result of one rule of a program's pack, with what a reader needs to understand it without the pack. */
export type ProgramResult = Result & {
	title: string;
	level: Level;
	/** The sentence of the program's page the rule comes from. */
	says: string;
	/** The page the sentence is on, when it is not the program's own page. */
	page?: string;
	/**
	 * The question the rule raised (its candidate's, or one made from its title for a README in
	 * another language that its words cannot judge), set whenever one was raised (also once a
	 * person has answered, so the answer can be changed). The answer is kept under the rule's id,
	 * like an assisted rule's.
	 */
	asks?: string;
};

/** What a program's pack found, grouped under the program's name. */
export type ProgramReport = {
	id: string;
	name: string;
	/** The public page the pack's rules come from. */
	page: string;
	/** The day the page was read. */
	readOn: string;
	/** Every rule of the pack, in its order; one that does not apply to this project is `na`. */
	results: ProgramResult[];
	counts: Record<Status, number>;
};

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
	/**
	 * Set when the project was checked against a program's own rules as well. The verdict counts
	 * them: a required rule of the pack that fails makes it `needs-changes`.
	 */
	program?: ProgramReport;
	rateLimit?: RateLimit;
};

/** One reason why a verdict cannot be given yet. */
export type OpenReason =
	| { kind: "question"; ruleIds: string[] }
	| { kind: "unavailable"; ruleIds: string[] }
	| { kind: "not-implemented"; ruleIds: string[] }
	| { kind: "type-unknown" };
