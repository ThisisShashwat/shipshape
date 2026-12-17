// What a program pack must look like, whoever wrote it: the built-in packs, a file a person made by
// hand or in the web app's editor, or what a browser kept. The input is unknown JSON; what comes
// back is a `ProgramPack` built from the known fields only, or every reason it is not one, each
// saying where (the pack, or the rule's number). The built-in packs are held to the same schema by
// `programs.test.ts`, so a pack that passes here is one the engine can run.
import { isCalendarDate } from "../../model/calendar-date.ts";
import {
	type Predicate,
	type ProgramPack,
	type ProgramRule,
	programStatuses,
} from "../../model/program.ts";
import { projectTypes } from "../../model/project-type.ts";
import type { AppliesTo, Level } from "../../model/rule.ts";

/** How much a pack may hold: a file cannot fill the storage of a browser, or the screen. */
export const packLimits = {
	rules: 40,
	listItems: 60,
	itemLength: 200,
	titleLength: 200,
	nameLength: 80,
	idLength: 24,
} as const;

export const predicateKinds = [
	"languagesWithin",
	"filesPresent",
	"filesAbsent",
	"dependenciesPresent",
	"dependenciesAbsent",
	"sizeAtMostKb",
	"topicsAtLeast",
	"hostIn",
	"hostNotIn",
	"readmeMentions",
	"readmeSection",
	"readmeImagesAtLeast",
	"pagesWithout",
	"cssPresent",
	"faviconPresent",
] as const satisfies readonly Predicate["kind"][];

export type PackCheck =
	| { ok: true; pack: ProgramPack }
	| { ok: false; errors: readonly string[] };

const hostPattern = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const pagePattern = /^https:\/\/[^\s/]+\.[^\s/]+\S*$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** Collects what is wrong; each reader says where it is reading. */
type Errors = string[];

function onlyKnown(
	value: Record<string, unknown>,
	known: readonly string[],
	where: string,
	errors: Errors,
): void {
	for (const key of Object.keys(value)) {
		if (!known.includes(key)) {
			errors.push(
				`${where}: '${key}' is not a field here (the fields are ${known.join(", ")})`,
			);
		}
	}
}

function textOf(
	value: unknown,
	where: string,
	range: { min: number; max: number },
	errors: Errors,
): string | undefined {
	if (typeof value !== "string") {
		errors.push(`${where} must be text`);
		return undefined;
	}
	if (value.trim().length < range.min || value.length > range.max) {
		const size =
			range.min <= 1
				? `text of at most ${range.max} characters, and not empty`
				: `${range.min} to ${range.max} characters`;
		errors.push(`${where} must be ${size} (it is ${value.length})`);
		return undefined;
	}
	return value;
}

/** A list of words, patterns or names; `rule` says what an item must be, and returns the problem with it. */
function listOf(
	value: unknown,
	where: string,
	errors: Errors,
	rule: (item: string) => string | undefined = () => undefined,
): string[] | undefined {
	if (!Array.isArray(value) || value.length === 0) {
		errors.push(`${where} must be a list with at least one item`);
		return undefined;
	}
	if (value.length > packLimits.listItems) {
		errors.push(
			`${where} has ${value.length} items, and at most ${packLimits.listItems} are allowed`,
		);
		return undefined;
	}
	const items: string[] = [];
	for (const item of value) {
		if (typeof item !== "string" || item.trim() === "") {
			errors.push(`${where} must hold only text that is not empty`);
			return undefined;
		}
		const problem =
			item.length > packLimits.itemLength
				? `is over ${packLimits.itemLength} characters`
				: rule(item);
		if (problem) {
			errors.push(`${where}: '${item.slice(0, 40)}' ${problem}`);
			return undefined;
		}
		items.push(item);
	}
	return items;
}

const lowerCase = (item: string) =>
	item === item.toLowerCase() ? undefined : "must be written in lower case";
const hostRule = (item: string) =>
	hostPattern.test(item)
		? undefined
		: "is not a host (write example.com, or *.example.com for any subdomain)";

function numberOf(
	value: unknown,
	where: string,
	errors: Errors,
	range: { min: number; max: number; whole: boolean; minIsOpen?: boolean },
): number | undefined {
	const outside =
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		(range.whole && !Number.isInteger(value)) ||
		(range.minIsOpen ? value <= range.min : value < range.min) ||
		value > range.max;
	if (outside) {
		errors.push(
			`${where} must be ${range.whole ? "a whole number" : "a number"} ${range.minIsOpen ? `over ${range.min}` : `from ${range.min}`} up to ${range.max}`,
		);
		return undefined;
	}
	return value;
}

/** The test a rule is made of, or nothing (with the reasons in `errors`). */
function predicateOf(
	value: unknown,
	where: string,
	errors: Errors,
): Predicate | undefined {
	if (!isRecord(value)) {
		errors.push(`${where} must be an object with a kind`);
		return undefined;
	}
	const kind = value.kind;
	const fields = (names: string[]) =>
		onlyKnown(value, ["kind", ...names], where, errors);
	switch (kind) {
		case "languagesWithin": {
			fields(["allowed", "minShare"]);
			const allowed = listOf(value.allowed, `${where} allowed`, errors);
			const minShare = numberOf(value.minShare, `${where} minShare`, errors, {
				min: 0,
				max: 1,
				whole: false,
				minIsOpen: true,
			});
			return allowed && minShare !== undefined
				? { kind, allowed, minShare }
				: undefined;
		}
		case "filesPresent":
		case "filesAbsent": {
			fields(["globs"]);
			const globs = listOf(value.globs, `${where} globs`, errors);
			return globs ? { kind, globs } : undefined;
		}
		case "dependenciesPresent":
		case "dependenciesAbsent": {
			fields(["names"]);
			const names = listOf(value.names, `${where} names`, errors, lowerCase);
			return names ? { kind, names } : undefined;
		}
		case "sizeAtMostKb": {
			fields(["kb", "among"]);
			const kb = numberOf(value.kb, `${where} kb`, errors, {
				min: 0,
				max: 1_000_000,
				whole: false,
				minIsOpen: true,
			});
			const among = listOf(value.among, `${where} among`, errors);
			return kb !== undefined && among ? { kind, kb, among } : undefined;
		}
		case "topicsAtLeast":
		case "readmeImagesAtLeast": {
			fields(["count"]);
			const count = numberOf(value.count, `${where} count`, errors, {
				min: 1,
				max: 1000,
				whole: true,
			});
			return count === undefined ? undefined : { kind, count };
		}
		case "hostIn":
		case "hostNotIn": {
			fields(["hosts"]);
			const hosts = listOf(value.hosts, `${where} hosts`, errors, hostRule);
			return hosts ? { kind, hosts } : undefined;
		}
		case "readmeMentions":
		case "readmeSection": {
			fields(["words"]);
			const words = listOf(value.words, `${where} words`, errors, lowerCase);
			return words ? { kind, words } : undefined;
		}
		case "pagesWithout": {
			fields(["feature"]);
			if (value.feature === "css" || value.feature === "javascript") {
				return { kind, feature: value.feature };
			}
			errors.push(`${where} feature must be "css" or "javascript"`);
			return undefined;
		}
		case "cssPresent":
		case "faviconPresent": {
			fields([]);
			return { kind };
		}
		default:
			errors.push(
				`${where} kind ${typeof kind === "string" ? `'${kind}' is not a kind of test` : "is missing"} (the kinds are ${predicateKinds.join(", ")})`,
			);
			return undefined;
	}
}

function appliesToOf(
	value: unknown,
	where: string,
	errors: Errors,
): AppliesTo | undefined {
	if (value === "all" || value === "software") return value;
	if (
		Array.isArray(value) &&
		value.length > 0 &&
		value.every((type) => (projectTypes as readonly unknown[]).includes(type))
	) {
		return value as AppliesTo;
	}
	errors.push(
		`${where} appliesTo must be "all", "software", or a list of project types from ${projectTypes.join(", ")}`,
	);
	return undefined;
}

/**
 * A rule's `condition` or `candidate`: a predicate and the sentence that goes with it (what the
 * condition describes, what the candidate asks). Nothing when the field is left out.
 */
function withText(
	value: unknown,
	textField: "describes" | "asks",
	where: string,
	errors: Errors,
): { predicate: Predicate; text: string } | undefined {
	if (value === undefined) return undefined;
	if (!isRecord(value)) {
		errors.push(`${where} must be an object with a predicate and ${textField}`);
		return undefined;
	}
	onlyKnown(value, ["predicate", textField], where, errors);
	const predicate = predicateOf(value.predicate, `${where} predicate`, errors);
	const text = textOf(
		value[textField],
		`${where} ${textField}`,
		{ min: 1, max: textField === "asks" ? 300 : packLimits.titleLength },
		errors,
	);
	return predicate && text !== undefined ? { predicate, text } : undefined;
}

const ruleFields = [
	"id",
	"title",
	"level",
	"appliesTo",
	"condition",
	"predicate",
	"candidate",
	"fix",
	"says",
	"page",
];

function ruleOf(
	value: unknown,
	number: number,
	packId: string,
	errors: Errors,
): ProgramRule | undefined {
	const where = `rule ${number}`;
	if (!isRecord(value)) {
		errors.push(`${where} must be an object`);
		return undefined;
	}
	const before = errors.length;
	onlyKnown(value, ruleFields, where, errors);
	const id = `PROG-${packId.toUpperCase()}-${number}`;
	if (value.id !== id) {
		errors.push(
			`${where}: its id must be ${id} (the pack's id, then the rule's place in the list)`,
		);
	}
	const title = textOf(
		value.title,
		`${where} title`,
		{ min: 1, max: packLimits.titleLength },
		errors,
	);
	const level: Level | undefined =
		value.level === "required" || value.level === "recommended"
			? value.level
			: undefined;
	if (!level) errors.push(`${where} level must be "required" or "recommended"`);
	const appliesTo = appliesToOf(value.appliesTo, where, errors);
	const predicate = predicateOf(value.predicate, `${where} predicate`, errors);
	const fix = textOf(value.fix, `${where} fix`, { min: 20, max: 400 }, errors);
	const says = textOf(
		value.says,
		`${where} says`,
		{ min: 10, max: 300 },
		errors,
	);
	let page: string | undefined;
	if (value.page !== undefined) {
		if (typeof value.page === "string" && pagePattern.test(value.page)) {
			page = value.page;
		} else errors.push(`${where} page must be an https address`);
	}
	const condition = withText(
		value.condition,
		"describes",
		`${where} condition`,
		errors,
	);
	const candidate = withText(
		value.candidate,
		"asks",
		`${where} candidate`,
		errors,
	);
	if (
		errors.length > before ||
		!title ||
		!level ||
		!appliesTo ||
		!predicate ||
		!fix ||
		!says
	) {
		return undefined;
	}
	return {
		id,
		title,
		level,
		appliesTo,
		...(condition
			? {
					condition: {
						predicate: condition.predicate,
						describes: condition.text,
					},
				}
			: {}),
		predicate,
		...(candidate
			? { candidate: { predicate: candidate.predicate, asks: candidate.text } }
			: {}),
		fix,
		says,
		...(page === undefined ? {} : { page }),
	};
}

const packFields = [
	"id",
	"name",
	"page",
	"readOn",
	"status",
	"statusObserved",
	"endDate",
	"rules",
];

/** The optional `endDate`: a calendar day, and only beside a status, so it always says as of when. */
function endDateOf(
	value: Record<string, unknown>,
	errors: Errors,
): Pick<ProgramPack, "endDate"> {
	const { endDate, status } = value;
	if (endDate === undefined) return {};
	if (typeof endDate !== "string" || !isCalendarDate(endDate)) {
		errors.push(
			"the pack's endDate must be a date written year-month-day, the day Hack Club's list gives for the program's end",
		);
		return {};
	}
	if (status === undefined) {
		errors.push(
			"the pack's endDate comes with a status and the day it was read, so it says as of when",
		);
		return {};
	}
	return { endDate };
}

/** The optional `status` and the day it was read: both or neither, so a status always says as of when. */
function statusOf(
	value: Record<string, unknown>,
	errors: Errors,
): Pick<ProgramPack, "status" | "statusObserved"> {
	const { status, statusObserved } = value;
	if (status === undefined && statusObserved === undefined) return {};
	const known = programStatuses.find((one) => one === status);
	if (known === undefined) {
		errors.push(
			`the pack's status must be one of ${programStatuses.join(", ")}`,
		);
	}
	if (typeof statusObserved !== "string" || !isCalendarDate(statusObserved)) {
		errors.push(
			"the pack's statusObserved must be a date written year-month-day, the day its status was read (a status comes with it)",
		);
	}
	return known !== undefined &&
		typeof statusObserved === "string" &&
		isCalendarDate(statusObserved)
		? { status: known, statusObserved }
		: {};
}

/** Check unknown JSON against the schema of a pack. */
export function validatePack(value: unknown): PackCheck {
	const errors: Errors = [];
	if (!isRecord(value)) {
		return {
			ok: false,
			errors: ["A pack is an object with an id, name, page, readOn and rules"],
		};
	}
	onlyKnown(value, packFields, "the pack", errors);
	const id =
		typeof value.id === "string" &&
		/^[a-z0-9]+$/.test(value.id) &&
		value.id.length <= packLimits.idLength
			? value.id
			: undefined;
	if (id === undefined) {
		errors.push(
			`the pack's id must be lower case letters and digits only, up to ${packLimits.idLength}`,
		);
	}
	const name = textOf(
		value.name,
		"the pack's name",
		{ min: 1, max: packLimits.nameLength },
		errors,
	);
	const page =
		typeof value.page === "string" && pagePattern.test(value.page)
			? value.page
			: undefined;
	if (page === undefined)
		errors.push(
			"the pack's page must be an https address, the program's public page",
		);
	const readOn =
		typeof value.readOn === "string" && isCalendarDate(value.readOn)
			? value.readOn
			: undefined;
	if (readOn === undefined)
		errors.push(
			"the pack's readOn must be a date written year-month-day, such as 2026-12-12",
		);
	const standing = {
		...statusOf(value, errors),
		...endDateOf(value, errors),
	};
	const list = value.rules;
	const rules: ProgramRule[] = [];
	if (!Array.isArray(list) || list.length === 0) {
		errors.push("the pack's rules must be a list with at least one rule");
	} else if (list.length > packLimits.rules) {
		errors.push(
			`the pack has ${list.length} rules, and at most ${packLimits.rules} are allowed`,
		);
	} else if (id !== undefined) {
		list.forEach((item, index) => {
			const rule = ruleOf(item, index + 1, id, errors);
			if (rule) rules.push(rule);
		});
	}
	if (
		errors.length > 0 ||
		id === undefined ||
		name === undefined ||
		page === undefined ||
		readOn === undefined
	) {
		return { ok: false, errors };
	}
	return { ok: true, pack: { id, name, page, readOn, ...standing, rules } };
}

/** Read a pack from the text of a JSON file: what is wrong with the text, or with the pack. */
export function parsePack(text: string): PackCheck {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return {
			ok: false,
			errors: ["The text is not JSON: a pack file is one JSON object"],
		};
	}
	return validatePack(value);
}
