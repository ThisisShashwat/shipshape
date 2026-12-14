import type { FactKey } from "./fact.ts";
import type { ProjectType } from "./project-type.ts";
import type { SourceRef } from "./source-key.ts";

/**
 * Where a rule sits in the report. The order is the order of the sections in docs/ship-requirements.md;
 * the five areas after "playable" are the five groups of section 7, the rules of each type of project.
 */
export const areas = [
	"fields",
	"code",
	"readme",
	"history",
	"license",
	"playable",
	"web-and-games",
	"mobile-and-desktop",
	"cli-and-libraries",
	"extensions-bots-mods",
	"other-types",
	"hosts",
	"screenshot",
	"description",
	"hardware",
	"eligibility",
	"duplicates",
	"reproducibility",
	"verdicts",
	"report",
] as const;

export type Area = (typeof areas)[number];

/** Required rules come from "must" and "cannot" in the guidelines; recommended ones from "should". */
export type Level = "required" | "recommended";

/**
 * Automated rules are decided by data. An assisted rule needs a person's judgement unless the data
 * already decides it: shipshape shows the evidence and asks one yes or no question.
 */
export type Mode = "automated" | "assisted";

/** `software` is every project type except `hardware`; `all` is every type. */
export type AppliesTo = "all" | "software" | readonly ProjectType[];

export type Question = {
	/** Phrased so that "yes" means the rule is met. */
	text: string;
	/** What is shown above the question. */
	evidence: readonly string[];
	/** A fixed reminder shown beside the question. */
	hint?: string;
};

/** The catalogue entry for one rule. The rule's logic lives in the checks, not here. */
export type RuleMeta = {
	id: string;
	title: string;
	area: Area;
	appliesTo: AppliesTo;
	level: Level;
	mode: Mode;
	/** Absent means version 1. */
	milestone?: 2;
	/** The facts the engine must gather for this rule. */
	needs: readonly FactKey[];
	sources: readonly SourceRef[];
	/** Advice for the maker when the rule fails or warns. */
	fix: string;
	/** Assisted rules only. */
	question?: Question;
	/**
	 * The rule judges the Playable URL as one type of project needs it (a store link for a mobile
	 * app, a package page for a command-line tool). A project of two types needs one accepted form of
	 * any of its types, so the engine sets this rule aside, with the reason, when another chosen type
	 * accepts the link's form and none of this rule's types does (`engine/hybrid.ts`).
	 */
	judgesLink?: true;
	/**
	 * Set for the rules that describe shipshape's own output (the verdicts and the report). They are
	 * decided by the engine or the report writer, not by a check, so they never appear in the check registry.
	 */
	implementedBy?: "engine" | "report";
	/**
	 * An automated rule whose check looks for English words in the README. On a README in another
	 * language it cannot judge, so the result is a question for the person who reads it (`Result.asks`,
	 * made from the title), and the answers file takes an answer under this rule's id. A test keeps
	 * the flag in step with the checks.
	 */
	readsEnglish?: true;
};
