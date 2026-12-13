import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

export const duplicateRules: readonly RuleMeta[] = [
	{
		id: "DUP-SHARED-URL",
		title: "A Code URL shared with another project is flagged",
		area: "duplicates",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [
			cite("F", "Sometimes Required Fields, row 1"),
			cite("D", "What is not allowed"),
		],
		fix: "If another project uses the same repository, write down why: a team project, an update to an earlier project, or a project approved for more than one program.",
	},
	{
		id: "DUP-PREVIOUS",
		title: "This code was not submitted before without a good reason",
		area: "duplicates",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: [],
		sources: [
			cite("D", "intro"),
			cite("D", "What is not allowed"),
			cite("D", "Attribution"),
		],
		fix: "Submit each project once. If you are submitting this work again, make sure it is a team project, a real update, or a project approved for more than one program, and say which.",
		question: {
			text: "Is this free of an earlier submission of the same code, or is it a legitimate case?",
			evidence: ["Shared Code URL in the batch", "The earlier date if given"],
		},
	},
	{
		id: "DUP-JUSTIFIED",
		title: "A duplicate is justified, and the reason is written down",
		area: "duplicates",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: [],
		sources: [cite("C", "criteria 1 and 13"), cite("D", "What is not allowed")],
		fix: "Write down which case it is (a team project, an update, or approved for more than one program) and why, in the notes that go with the submission.",
		question: {
			text: "If it duplicates another submission, is it a team project, an update or an approved cross-program case, with the reason written down?",
			evidence: ["The shared Code URL"],
		},
	},
	{
		id: "DUP-UPDATE-NEW-WORK",
		title: "An update is meaningful and covers only the new work",
		area: "duplicates",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["since"],
		sources: [
			cite("D", "Same-program updates"),
			cite("D", "Cross-program updates"),
			cite("H1", "Project Updates"),
		],
		fix: "When you update an earlier project, make a real improvement, say in the description that it is an update and what changed, and count only the new work.",
		question: {
			text: "If it is an update, is it a meaningful update that is described as one and covers only new work?",
			evidence: [
				"The earlier date if given",
				"Commits since the earlier date",
				"Files changed since the earlier date",
				"The changed files",
			],
		},
	},
];
