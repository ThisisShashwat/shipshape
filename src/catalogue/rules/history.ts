import type { RuleMeta } from "../../model/rule.ts";
import { allExcept } from "../applies.ts";
import { cite } from "../sources.ts";

const notContribution = allExcept("contribution");

export const historyRules: readonly RuleMeta[] = [
	{
		id: "HIST-MULTI",
		title: "The repository has several commits",
		area: "history",
		appliesTo: notContribution,
		level: "required",
		mode: "automated",
		needs: ["commits"],
		sources: [cite("F", "Code URL, item 4")],
		fix: "Commit as you go: after each working step, make a commit with a short message saying what you changed. A single commit gives a reviewer no way to see how the project was built.",
	},
	{
		id: "HIST-SPREAD",
		title: "The commits are spread over time",
		area: "history",
		appliesTo: notContribution,
		level: "recommended",
		mode: "automated",
		needs: ["commits"],
		sources: [cite("F", 'Code URL, item 4 ("over time")')],
		fix: "If you worked over several sessions, commit at the end of each one so the dates show it. A project built in a single day is fine too; this is only a suggestion.",
	},
	{
		id: "HIST-STORY",
		title: "The history shows the project being built step by step",
		area: "history",
		appliesTo: notContribution,
		level: "recommended",
		mode: "assisted",
		needs: ["commits", "tree"],
		sources: [
			cite("F", "Code URL, item 4"),
			cite("H1", "Reason for Deflation 1, bullet 1"),
		],
		fix: "Keep a history that tells the story: small commits with clear messages, from the first working version to the finished project, instead of one big commit at the end.",
		question: {
			text: "Does the commit history show the project being built step by step?",
			evidence: [
				"Commit count",
				"Dates",
				"Distinct days",
				"Share of the final files in the first commit",
				"Author and committer date differences",
				"The last ten commit subjects",
			],
		},
	},
	{
		id: "HIST-SIGNIFICANT",
		title: "Several commits are real changes",
		area: "history",
		appliesTo: notContribution,
		level: "recommended",
		mode: "automated",
		milestone: 2,
		needs: ["commits"],
		sources: [cite("H2", "Additional Justification, bullet 1")],
		fix: "Make each commit a real step, such as a feature, a fix or a test, rather than only README tweaks, so the history shows what you built.",
	},
];
