import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

export const descriptionRules: readonly RuleMeta[] = [
	{
		id: "DESC-CLEAR",
		title: "The description says what the project is and what it is for",
		area: "description",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: ["repo", "readme"],
		sources: [cite("F", "Description")],
		fix: "Write one to three sentences saying what the project is and what it is for, in your own words. For example: 'A web app that turns your reading list into a weekly digest.'",
	},
	{
		id: "DESC-MATCHES",
		title: "The project works as the description says",
		area: "description",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["readme", "tree"],
		sources: [
			cite("C", "criteria 6 and 7 (the feature part)"),
			cite("F", "Description"),
		],
		fix: "Make the description and the project agree: remove features that do not exist yet, or build them. A short, accurate list of what works is better than a long wish list.",
		question: {
			text: "Does the project do what the description says?",
			evidence: [
				"The claims in the description",
				"Where each appears in the project",
			],
		},
	},
];
