import type { Why } from "./fact.ts";
import type { RateLimit } from "./github.ts";
import type { Result, Status, Verdict } from "./outcome.ts";
import type { ProgramStatus } from "./program.ts";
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
};

/** What a program's pack found, grouped under the program's name. */
export type ProgramReport = {
	id: string;
	name: string;
	/** The public page the pack's rules come from. */
	page: string;
	/** The day the page was read. */
	readOn: string;
	/** What Hack Club's list of programs said of the program on `statusObserved`; both or neither, left out for a pack that holds none (a pack of your own). */
	status?: ProgramStatus;
	statusObserved?: string;
	/** The end date the list gave the program on `statusObserved`, a day; only with a status, and left out when the list has none. */
	endDate?: string;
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
	/** A guard: rules the engine has no check for, never counted as passed. Empty, since every rule has a check. */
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
