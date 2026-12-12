import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

// A "no" answer to ELIG-NOT-PAID-WORK, ELIG-NOT-SCHOOL, ELIG-NOT-EXT-HACKATHON (with no exception) or
// ELIG-ORIGINAL, and a failed ELIG-FORMAT, make the verdict "not eligible".
export const eligibilityRules: readonly RuleMeta[] = [
	{
		id: "ELIG-NOT-PAID-WORK",
		title: "The project was not built as part of paid work for Hack Club",
		area: "eligibility",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["repo"],
		sources: [cite("E", "Paid Hack Club work"), cite("C", "criterion 5")],
		fix: "Projects built as part of paid work for Hack Club cannot be submitted. A personal project made on your own unpaid time is fine; if you are not sure which this is, ask the program's staff before submitting.",
		question: {
			text: "Was this made on the submitter's own unpaid time, and not as part of paid work for Hack Club?",
			evidence: [
				"Whether the repository belongs to Hack Club's GitHub organization",
			],
		},
	},
	{
		id: "ELIG-NOT-SCHOOL",
		title: "The project was not made as a school assignment",
		area: "eligibility",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["repo", "readme"],
		sources: [cite("E", "School Assignments"), cite("C", "criterion 4")],
		fix: "Projects made for a class or a school assignment cannot be submitted. If this one is your own idea made outside school, say so in the README, so that words like 'assignment' or a course name do not confuse a reviewer.",
		question: {
			text: "Is this free of any school assignment?",
			evidence: ["Keyword hits"],
		},
	},
	{
		id: "ELIG-NOT-EXT-HACKATHON",
		title: "The project was not made for another organization's hackathon",
		area: "eligibility",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["repo", "readme"],
		sources: [cite("E", "External Hackathons, intro and items 1 and 2")],
		fix: "Projects made for a hackathon that is not Hack Club's cannot be submitted, with two exceptions: the project was registered in a Hack Club program before the hackathon began, or you kept working on it afterwards (then only the later work counts). Say which applies.",
		question: {
			text: "Was this made outside any hackathon that is not Hack Club's, or does one of the two exceptions apply?",
			evidence: ["Keyword hits"],
		},
	},
	{
		id: "ELIG-FORMAT",
		title: "The project is not in a disallowed format such as Scratch",
		area: "eligibility",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: ["tree", "readme"],
		sources: [cite("E", "Disallowed Formats")],
		fix: "Block-coding projects such as Scratch are not accepted. Build the idea in a text-based language instead. If you think your case deserves an exception, contact Hack Club's Quality and Integrity team before you submit.",
	},
	{
		id: "ELIG-ORIGINAL",
		title: "The project is original work, beyond any tutorial it started from",
		area: "eligibility",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["repo", "readme", "commits", "tree"],
		sources: [cite("C", "criterion 3")],
		fix: "Add your own work to anything you started from: new features, your own design, your own data. In the README, link the tutorial or project you built on and say what you changed.",
		question: {
			text: "Does the project show the submitter's own work beyond any tutorial or source it started from?",
			evidence: [
				"Fork or template origin",
				"README match",
				"First-commit share",
			],
		},
	},
];
