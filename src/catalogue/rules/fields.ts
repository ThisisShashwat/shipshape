import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

export const fieldRules: readonly RuleMeta[] = [
	{
		id: "FIELD-CODE-URL",
		title: "A Code URL is given",
		area: "fields",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("F", "table"), cite("C", "criterion 8")],
		fix: "Paste the link to your project's repository into the Code URL field, for example https://github.com/your-name/your-project.",
	},
	{
		id: "FIELD-PLAY-URL",
		title: "A Playable URL is given",
		area: "fields",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("F", "table"), cite("C", "criterion 8")],
		fix: "Add a Playable URL: a link where a reviewer can try your project, such as your hosted site, a download page or a store listing.",
	},
	{
		id: "FIELD-SHOT",
		title: "A screenshot is given",
		area: "fields",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("F", "table"), cite("C", "criterion 8")],
		fix: "Add a link to a screenshot: a direct link to an image file that shows your project running. A picture of the real thing helps a reviewer a lot.",
	},
	{
		id: "FIELD-DESC",
		title: "A description is given",
		area: "fields",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("F", "table"), cite("C", "criterion 8")],
		fix: "Add a short description: one or two sentences on what your project is and what it does.",
	},
];
