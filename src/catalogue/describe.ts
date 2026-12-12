import { type Area, areas, type RuleMeta } from "../model/rule.ts";

/** The heading of each area in the report, the Rules page and the `rules` command. */
export const areaTitles: Record<Area, string> = {
	fields: "Submission fields",
	code: "Code URL",
	readme: "README",
	history: "History",
	license: "License",
	playable: "Playable URL",
	"web-and-games": "Web apps and games",
	"mobile-and-desktop": "Mobile and desktop apps",
	"cli-and-libraries": "Command-line tools and libraries",
	"extensions-bots-mods": "Browser extensions, bots, mods and plugins",
	"other-types":
		"Containers, low-level software, contributions and self-hosted software",
	hosts: "Hosts",
	screenshot: "Screenshot",
	description: "Description",
	hardware: "Hardware files",
	eligibility: "Eligibility",
	duplicates: "Duplicates and updates",
	reproducibility: "Reproducibility",
	verdicts: "Verdicts",
	report: "The report",
};

export type AreaGroup = {
	area: Area;
	title: string;
	rules: readonly RuleMeta[];
};

/** The rules grouped by area, areas in report order, rules in the order given; empty areas are left out. */
export function describeRules(rules: readonly RuleMeta[]): AreaGroup[] {
	return areas.flatMap((area) => {
		const inArea = rules.filter((rule) => rule.area === area);
		if (inArea.length === 0) return [];
		return [{ area, title: areaTitles[area], rules: inArea }];
	});
}
