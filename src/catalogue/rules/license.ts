import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

export const licenseRules: readonly RuleMeta[] = [
	{
		id: "LIC-PRESENT",
		title: "The repository has a license",
		area: "license",
		appliesTo: "all",
		level: "recommended",
		mode: "automated",
		needs: ["repo", "tree", "readme"],
		sources: [cite("F", "Code URL, item 2")],
		fix: "A license is encouraged, though not required. On GitHub choose Add file, Create new file, name it LICENSE and pick a template. MIT is the simplest choice.",
	},
	{
		id: "LIC-OPEN",
		title: "The license lets others view and modify the code",
		area: "license",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: ["repo", "tree", "licenseText"],
		sources: [cite("F", "Code URL, item 2")],
		fix: "Pick a license that lets other people view and modify the code, such as MIT, Apache-2.0 or GPL-3.0. 'All rights reserved' and no-derivatives licenses do not allow that.",
	},
	{
		id: "LIC-CREDIT",
		title: "Work built on open-source code follows its license and credits it",
		area: "license",
		appliesTo: "all",
		level: "recommended",
		mode: "assisted",
		needs: ["repo", "readme", "tree"],
		sources: [cite("G2")],
		fix: "If you built on someone else's open-source project, keep its license file, say in the README what you started from and link to it, and follow the terms of its license.",
		question: {
			text: "Does the project follow the license of the work it builds on, and credit it?",
			evidence: [
				"Fork parent",
				"Template origin",
				"README credits",
				"A NOTICE file",
			],
		},
	},
];
