import { daysUntil } from "../model/calendar-date.ts";
import type { ProgramPack, ProgramStatus } from "../model/program.ts";
import { projectTypes } from "../model/project-type.ts";
import type { ProgramReport } from "../model/report.ts";
import {
	type AppliesTo,
	type Area,
	areas,
	type RuleMeta,
} from "../model/rule.ts";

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

/**
 * Who a rule is for, in a few words: `all`, `software`, the types it names, or, for a long list,
 * every type but the ones it leaves out.
 */
export function appliesLabel(appliesTo: AppliesTo): string {
	if (appliesTo === "all" || appliesTo === "software") return appliesTo;
	if (appliesTo.length <= projectTypes.length / 2) return appliesTo.join(", ");
	const left = projectTypes.filter((type) => !appliesTo.includes(type));
	return `all but ${left.join(", ")}`;
}

const statusWords: Record<ProgramStatus, string> = {
	upcoming: "upcoming",
	ongoing: "ongoing",
	ended: "ended",
	unlisted: "not in Hack Club's list of programs",
};

/**
 * What a pack knows of its program's status, with the day: "ended, as of 2026-12-13", and for a
 * program that is not over, its end date: "ongoing, ends 2026-12-30 (as of 2026-12-16)". Nothing for
 * a pack that holds none.
 */
export function programStatusLabel(
	pack: Pick<ProgramPack, "status" | "statusObserved" | "endDate">,
): string | undefined {
	const { status, statusObserved, endDate } = pack;
	if (status === undefined || statusObserved === undefined) return;
	if (endDate === undefined || status === "ended" || status === "unlisted") {
		return `${statusWords[status]}, as of ${statusObserved}`;
	}
	return `${statusWords[status]}, ends ${endDate} (as of ${statusObserved})`;
}

/** A program's name in a list to choose from: an ended program says so, so its rules are not chosen without knowing. */
export function programChoiceName(
	pack: Pick<ProgramPack, "name" | "status">,
): string {
	return pack.status === "ended" ? `${pack.name} (ended)` : pack.name;
}

/** How many days ahead a running program's end date is said in a report. */
export const deadlineWindowDays = 60;

function inDays(days: number): string {
	if (days === 0) return "today";
	return days === 1 ? "tomorrow" : `in ${days} days`;
}

/**
 * The end date of a running program, as a sentence, when it is near or has gone by: within
 * `deadlineWindowDays` of the day of the check, or already past (the list may not have moved the
 * program to `ended` yet). Nothing for a far date or no date.
 */
function deadlineNote(
	name: string,
	endDate: string | undefined,
	observed: string,
	today: string,
): string | undefined {
	if (endDate === undefined) return;
	const days = daysUntil(today, endDate);
	if (days > deadlineWindowDays) return;
	const given = `Hack Club's list of programs gives ${name}'s end date as ${endDate} (as of ${observed})`;
	if (days < 0) {
		return `${given}, which has passed: it may no longer take submissions.`;
	}
	return `${given}. That is ${inDays(days)}.`;
}

/**
 * What a report against a program should say about whether the program is running: the list has it
 * as `ended`, or has no entry for it, or it is running and its end date is within two months of the
 * day the report was made (`checkedAt`, the report's `generatedAt`) or past. Nothing for a running or
 * upcoming program with no near date, and nothing for a pack of your own, which holds no status.
 */
export function programStatusNote(
	program: Pick<
		ProgramReport,
		"name" | "status" | "statusObserved" | "endDate"
	>,
	checkedAt: string,
): string | undefined {
	const { name, status, statusObserved } = program;
	if (statusObserved === undefined) return;
	if (status === "ended") {
		return `Hack Club's list of programs shows ${name} as ended (as of ${statusObserved}). Its rules stay, for a late review or a copy of a project, but more submissions are not expected.`;
	}
	if (status === "unlisted") {
		return `${name} is not in Hack Club's list of programs (as of ${statusObserved}), so shipshape cannot tell whether it still takes submissions.`;
	}
	if (status === "ongoing") {
		return deadlineNote(
			name,
			program.endDate,
			statusObserved,
			checkedAt.slice(0, 10),
		);
	}
}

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
