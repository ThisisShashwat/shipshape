import { appliesLabel, programStatusLabel } from "../catalogue/describe.ts";
import type {
	ProgramPack,
	ProgramRule,
	ProgramStatus,
} from "../model/program.ts";
import { plain, type Style } from "./style.ts";

function ruleLine(rule: ProgramRule, width: number, style: Style): string {
	const when = rule.condition ? `, for ${rule.condition.describes}` : "";
	const facts = `${rule.level}, ${appliesLabel(rule.appliesTo)}${when}`;
	return `  ${style(["bold"], rule.id.padEnd(width))}  ${rule.title}\n  ${" ".repeat(width)}  ${style(["dim"], facts)}`;
}

/** The programs shipshape has rules for, for a terminal: each with where its rules come from and the rules. */
export function programsToText(
	programs: readonly ProgramPack[],
	style: Style = plain,
): string {
	const width = Math.max(
		0,
		...programs.flatMap((pack) => pack.rules.map((rule) => rule.id.length)),
	);
	const blocks = programs.map((pack) => {
		const status = programStatusLabel(pack);
		return [
			`${style(["bold"], pack.name)}  --program ${pack.id}`,
			`  from ${pack.page}, read ${pack.readOn}`,
			...(status ? [`  status: ${status}`] : []),
			...pack.rules.map((rule) => ruleLine(rule, width, style)),
		].join("\n");
	});
	const total = programs.reduce((sum, pack) => sum + pack.rules.length, 0);
	const summary = `${programs.length} programs, ${total} rules. Check against one with: shipshape check <code-url> --program <id>`;
	return `${[...blocks, summary].join("\n\n")}\n`;
}

type ProgramJson = {
	id: string;
	name: string;
	page: string;
	readOn: string;
	/** What Hack Club's list of programs said of the program, and the day it was read; left out when the pack holds none. */
	status?: ProgramStatus;
	statusObserved?: string;
	/** The end date the list gave, a day; left out when the pack holds none. */
	endDate?: string;
	rules: {
		id: string;
		title: string;
		level: ProgramRule["level"];
		appliesTo: ProgramRule["appliesTo"];
		/** Set when the rule is for one kind of project within the types it applies to. */
		onlyFor?: string;
		says: string;
		page: string;
		fix: string;
	}[];
};

function programJson(pack: ProgramPack): ProgramJson {
	return {
		id: pack.id,
		name: pack.name,
		page: pack.page,
		readOn: pack.readOn,
		...(pack.status === undefined || pack.statusObserved === undefined
			? {}
			: {
					status: pack.status,
					statusObserved: pack.statusObserved,
					...(pack.endDate === undefined ? {} : { endDate: pack.endDate }),
				}),
		rules: pack.rules.map((rule) => ({
			id: rule.id,
			title: rule.title,
			level: rule.level,
			appliesTo: rule.appliesTo,
			...(rule.condition ? { onlyFor: rule.condition.describes } : {}),
			says: rule.says,
			page: rule.page ?? pack.page,
			fix: rule.fix,
		})),
	};
}

/** The programs as JSON: the data a program needs to list them, with the page each rule comes from. */
export function programsToJson(programs: readonly ProgramPack[]): string {
	return `${JSON.stringify({ schemaVersion: 1, programs: programs.map(programJson) }, null, 2)}\n`;
}
