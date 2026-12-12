import { parseArgs } from "node:util";
import { type ProjectType, projectTypes } from "../model/project-type.ts";

/** How a command prints its result. `text` is the readable report for a terminal. */
export type Format = "text" | "md" | "json" | "comment";

export type CheckCommand = {
	command: "check";
	codeUrl: string;
	playableUrl: string;
	screenshotUrl?: string;
	description?: string;
	types?: ProjectType[];
	/** An ISO date, `2026-11-02`. */
	previousSubmissionDate?: string;
	answersPath?: string;
	format: Format;
	noColor: boolean;
};

export type RulesCommand = {
	command: "rules";
	format: "text" | "json";
	noColor: boolean;
};

export type Command =
	| CheckCommand
	| RulesCommand
	| { command: "help" }
	| { command: "version" };

/** The arguments, understood, or what is wrong with them in one sentence a person can act on. */
export type Parsed =
	| { ok: true; command: Command }
	| { ok: false; message: string };

const options = {
	help: { type: "boolean", short: "h" },
	version: { type: "boolean", short: "v" },
	playable: { type: "string" },
	screenshot: { type: "string" },
	description: { type: "string" },
	type: { type: "string", multiple: true },
	previous: { type: "string" },
	answers: { type: "string" },
	json: { type: "boolean" },
	md: { type: "boolean" },
	comment: { type: "boolean" },
	"no-color": { type: "boolean" },
} as const;

function readArgs(argv: readonly string[]) {
	return parseArgs({
		args: [...argv],
		options,
		allowPositionals: true,
		strict: true,
	});
}

type Values = ReturnType<typeof readArgs>["values"];

/** The options that only `check` takes. */
const checkOnly = [
	"playable",
	"screenshot",
	"description",
	"type",
	"previous",
	"answers",
	"md",
	"comment",
] as const;

const fail = (message: string): Parsed => ({ ok: false, message });

function chooseFormat(values: Values): Format | undefined {
	const chosen = (["json", "md", "comment"] as const).filter(
		(name) => values[name],
	);
	if (chosen.length > 1) return undefined;
	return chosen[0] ?? "text";
}

/** `cli,library` and `--type cli --type library` both give the two types; a word that is no type is named. */
function parseTypes(
	given: readonly string[],
): { types: ProjectType[] } | { message: string } {
	const types: ProjectType[] = [];
	for (const word of given.flatMap((value) => value.split(","))) {
		const type = word.trim();
		if (type === "") continue;
		if (!(projectTypes as readonly string[]).includes(type)) {
			return {
				message: `'${type}' is not a project type. Choose from: ${projectTypes.join(", ")}.`,
			};
		}
		if (!types.includes(type as ProjectType)) types.push(type as ProjectType);
	}
	return { types };
}

/** A calendar date as `YYYY-MM-DD`: the form is checked, and so is that the day exists. */
function isCalendarDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function parseCheck(values: Values, positionals: readonly string[]): Parsed {
	if (positionals.length === 0) {
		return fail(
			"check needs the Code URL of the project: shipshape check <code-url>",
		);
	}
	if (positionals.length > 1) {
		return fail(
			`check takes one Code URL, and got ${positionals.length}: ${positionals.join(" ")}. Put a link that holds spaces in quotes.`,
		);
	}
	const format = chooseFormat(values);
	if (format === undefined) {
		return fail("Choose one of --json, --md and --comment, not several.");
	}
	const types = parseTypes(values.type ?? []);
	if ("message" in types) return fail(types.message);
	if (values.previous !== undefined && !isCalendarDate(values.previous)) {
		return fail(
			`--previous takes a date written year-month-day, such as 2026-11-02, and got '${values.previous}'.`,
		);
	}
	return {
		ok: true,
		command: {
			command: "check",
			codeUrl: positionals[0] as string,
			playableUrl: values.playable ?? "",
			...(values.screenshot !== undefined
				? { screenshotUrl: values.screenshot }
				: {}),
			...(values.description !== undefined
				? { description: values.description }
				: {}),
			...(types.types.length > 0 ? { types: types.types } : {}),
			...(values.previous !== undefined
				? { previousSubmissionDate: values.previous }
				: {}),
			...(values.answers !== undefined ? { answersPath: values.answers } : {}),
			format,
			noColor: values["no-color"] === true,
		},
	};
}

function parseRules(values: Values, positionals: readonly string[]): Parsed {
	if (positionals.length > 0) {
		return fail(`rules takes no argument, and got ${positionals.join(" ")}.`);
	}
	const misplaced = checkOnly.find((name) => values[name] !== undefined);
	if (misplaced) {
		return fail(`--${misplaced} is an option of the check command.`);
	}
	return {
		ok: true,
		command: {
			command: "rules",
			format: values.json ? "json" : "text",
			noColor: values["no-color"] === true,
		},
	};
}

/**
 * Read the command line (without the program and script names). A mistake is returned as a
 * message and never thrown: the caller prints it and exits with the code for a usage error.
 */
export function parseCommandLine(argv: readonly string[]): Parsed {
	let read: ReturnType<typeof readArgs>;
	try {
		read = readArgs(argv);
	} catch (error) {
		return fail(error instanceof Error ? error.message : String(error));
	}
	const { values, positionals } = read;
	if (values.help) return { ok: true, command: { command: "help" } };
	if (values.version) return { ok: true, command: { command: "version" } };
	const [name, ...rest] = positionals;
	switch (name) {
		case "check":
			return parseCheck(values, rest);
		case "rules":
			return parseRules(values, rest);
		case undefined:
			return fail(
				"Say what to do: shipshape check <code-url>, or shipshape rules. shipshape --help shows everything.",
			);
		default:
			return fail(
				`'${name}' is not a command. The commands are check and rules; shipshape --help shows how to use them.`,
			);
	}
}
