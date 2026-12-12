import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

export const reproducibilityRules: readonly RuleMeta[] = [
	{
		id: "REPRO-MINIMAL",
		title: "Someone with little technical knowledge could recreate or try it",
		area: "reproducibility",
		appliesTo: "all",
		level: "required",
		mode: "assisted",
		needs: ["readme", "tree"],
		sources: [
			cite("F", "Reproducibility, intro"),
			cite("S", "Universal Ship Requirements, bullet 5"),
			cite("C", "criterion 12"),
		],
		fix: "Ask a friend who does not code to follow your README on their own. Wherever they get stuck, add the missing step, the missing file or the missing explanation.",
		question: {
			text: "Following only the README, could someone with little technical knowledge get it running or recreate it?",
			evidence: ["The setup steps and the related results"],
		},
	},
	{
		id: "REPRO-DEPS",
		title: "The project's dependencies are declared",
		area: "reproducibility",
		appliesTo: "software",
		level: "recommended",
		mode: "automated",
		needs: ["tree"],
		sources: [cite("F", "Reproducibility")],
		fix: "Declare what the project needs in the usual file for your language (package.json, requirements.txt or pyproject.toml, Cargo.toml, go.mod and so on), so that one command can install everything.",
	},
	{
		id: "REPRO-ENV",
		title: "Required settings and keys are documented with example values",
		area: "reproducibility",
		appliesTo: "software",
		level: "recommended",
		mode: "automated",
		needs: ["readme", "tree"],
		sources: [cite("F", "Reproducibility"), cite("G1")],
		fix: "List the settings and keys the project needs in the README, and commit an .env.example with made-up example values (never your real keys), so people know what to fill in.",
	},
];
