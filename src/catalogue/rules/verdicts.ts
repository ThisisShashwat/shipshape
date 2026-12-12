import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

// The verdict and report rules describe shipshape's own output. The engine and the report writer decide
// them, not a check, so they are exempt from the check registry (`implementedBy`).
export const verdictRules: readonly RuleMeta[] = [
	{
		id: "VERDICT-READY",
		title: "Ready: the project needs no changes",
		area: "verdicts",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("C", "Spot-check Verdicts")],
		fix: "Nothing to change. Keep the Playable URL working until the project has been reviewed, and submit it.",
		implementedBy: "engine",
	},
	{
		id: "VERDICT-CHANGES",
		title: "Needs changes: it can be resubmitted after the changes",
		area: "verdicts",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("C", "Spot-check Verdicts")],
		fix: "Work through the numbered changes in the review comment, check again until none are left, and then submit.",
		implementedBy: "engine",
	},
	{
		id: "VERDICT-NOT-ELIGIBLE",
		title: "Not eligible: it should not be resubmitted",
		area: "verdicts",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("C", "Spot-check Verdicts")],
		fix: "This project cannot be submitted as it stands. Check the answers you gave and the evidence shown; if one is wrong, change it and check again. If you disagree with the result, ask the program's staff.",
		implementedBy: "engine",
	},
	{
		// No page of the guidelines has this state; it keeps shipshape from saying "ready" too early.
		id: "VERDICT-OPEN",
		title:
			"Undecided: a required rule still needs a person or could not be read",
		area: "verdicts",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [],
		fix: "Answer the open questions in the report, or run the command line tool, which can read pages that a browser is not allowed to read.",
		implementedBy: "engine",
	},
	{
		id: "REPORT-EVIDENCE",
		title: "Every result carries evidence someone else can check",
		area: "report",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [
			cite("H2", "intro (the standard only)"),
			cite("C", "Disputing verdicts"),
		],
		fix: "If a result in a report shows no evidence, that is a mistake in shipshape and not in your project. Please report it, with the links of the project you checked.",
		implementedBy: "engine",
	},
	{
		id: "REPORT-COMMENT",
		title: "A review comment for the submitter is written",
		area: "report",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [
			cite("C", "Resubmitting Projects"),
			cite("H2", "what an internal record is not"),
		],
		fix: "Copy the review comment and send it with the project's link. If it reads wrongly, use the full report instead and tell the shipshape maintainers.",
		implementedBy: "report",
	},
];
