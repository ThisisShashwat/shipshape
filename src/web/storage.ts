import type { Answers } from "../engine/run.ts";
import { isCalendarDate } from "../model/calendar-date.ts";
import type { Answer, Status } from "../model/outcome.ts";
import { projectTypes } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import type { Snapshot } from "../report/snapshot.ts";
import { type CheckForm, emptyForm } from "./check-run.ts";
import { type QueueRow, type RowSummary, verdictOrder } from "./queue-view.ts";

/** The part of `Storage` the app uses, so a test can bring its own. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** One key holds everything the app keeps between visits. */
export const storageKey = "shipshape:v1";

/** Answers are kept for this many projects; the least recently answered are dropped. */
export const maxProjects = 200;

/** The queue is kept to this many rows. */
export const maxQueueRows = 500;

/** The last check of each project is kept for this many projects; the least recently checked are dropped. */
export const maxEarlier = 30;

/** A person's own program packs are kept up to this many. */
export const maxPacks = 20;

export type Theme = "system" | "light" | "dark";

/** The queue between visits: its rows (only the known fields of each) and what the table said about the rows already checked, by row number. */
export type SavedQueue = {
	rows: QueueRow[];
	results: Record<string, RowSummary>;
	/** The program the summaries were worked out for; they are kept only when it is still the one chosen. Absent means none. */
	program?: string;
};

/** Everything kept between visits. The token is here only when the person asked for it to be remembered. */
export type Saved = {
	theme: Theme;
	rememberToken: boolean;
	token: string;
	/** The id of the program whose rules are checked as well as the universal ones; empty for none. */
	program: string;
	form: CheckForm;
	/** The answers to assisted questions, by project and then by rule id. */
	answers: Record<string, Answers>;
	/** The last check of each project, by project key (the time, the verdict and each rule's status): what the next check of it is compared with. */
	earlier: Record<string, Snapshot>;
	queue: SavedQueue;
	/**
	 * The program packs the person made, as they were read. They are not checked here: the code that
	 * checks a pack is a file of its own (`pack-store.ts`), loaded when a pack is needed, and a
	 * value that is not a pack is dropped there.
	 */
	packs: readonly unknown[];
};

export const emptyQueue: SavedQueue = { rows: [], results: {} };

export const defaultSaved: Saved = {
	theme: "system",
	rememberToken: false,
	token: "",
	program: "",
	form: emptyForm,
	answers: {},
	earlier: {},
	queue: emptyQueue,
	packs: [],
};

const answerValues: readonly string[] = ["yes", "no", "unsure", "na"];

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isAnswer = (value: unknown): value is Answer =>
	typeof value === "string" && answerValues.includes(value);

/** Only the newest projects' answers: the object keeps the order they were added in. */
export function limitProjects(
	answers: Record<string, Answers>,
): Record<string, Answers> {
	return Object.fromEntries(Object.entries(answers).slice(-maxProjects));
}

/** Both sets of answers, a project's answers combined and the newer ones winning, the projects touched by `newer` now the newest. */
export function mergeAnswers(
	older: Record<string, Answers>,
	newer: Record<string, Answers>,
): Record<string, Answers> {
	const untouched = Object.entries(older).filter(([key]) => !(key in newer));
	const touched = Object.entries(newer).map(
		([key, given]) => [key, { ...older[key], ...given }] as const,
	);
	return limitProjects(Object.fromEntries([...untouched, ...touched]));
}

/** The answers in what was read: only a known answer to a rule id, and only the newest projects. */
function cleanAnswers(value: unknown): Record<string, Answers> {
	if (!isRecord(value)) return {};
	const projects: [string, Answers][] = [];
	for (const [project, given] of Object.entries(value)) {
		if (!isRecord(given) || project.length > 500) continue;
		const kept = Object.entries(given).filter(
			(entry): entry is [string, Answer] =>
				entry[0].length <= 64 && isAnswer(entry[1]),
		);
		if (kept.length > 0) projects.push([project, Object.fromEntries(kept)]);
	}
	return limitProjects(Object.fromEntries(projects));
}

const statusWords: readonly string[] = ["pass", "fail", "warn", "review", "na"];

/** The snapshots in what was read: a time, a known verdict and a known status for each rule id, and only the newest projects. */
function cleanEarlier(value: unknown): Record<string, Snapshot> {
	if (!isRecord(value)) return {};
	const projects: [string, Snapshot][] = [];
	for (const [project, item] of Object.entries(value)) {
		if (!isRecord(item) || project.length > 500) continue;
		const { at, verdict, statuses } = item;
		if (
			typeof at !== "string" ||
			Number.isNaN(Date.parse(at)) ||
			!verdictOrder.some((one) => one === verdict) ||
			!isRecord(statuses)
		) {
			continue;
		}
		const kept = Object.entries(statuses).filter(
			(entry): entry is [string, Status] =>
				entry[0].length <= 64 &&
				typeof entry[1] === "string" &&
				statusWords.includes(entry[1]),
		);
		projects.push([
			project,
			{
				at,
				verdict: verdict as Snapshot["verdict"],
				statuses: Object.fromEntries(kept),
			},
		]);
	}
	return Object.fromEntries(projects.slice(-maxEarlier));
}

function cleanForm(value: unknown): CheckForm {
	if (!isRecord(value)) return emptyForm;
	const text = (field: unknown) =>
		typeof field === "string" ? field.slice(0, 2000) : "";
	const previous = text(value.previousSubmissionDate);
	return {
		codeUrl: text(value.codeUrl),
		playableUrl: text(value.playableUrl),
		screenshotUrl: text(value.screenshotUrl),
		description: text(value.description),
		previousSubmissionDate: isCalendarDate(previous) ? previous : "",
		type: "",
	};
}

/** The id of a program as kept: the shape of one, not whether a pack has it (the pages ask the packs, which are loaded later). Empty is none. */
function cleanProgram(value: unknown): string {
	return typeof value === "string" && /^[a-z0-9]{1,32}$/.test(value)
		? value
		: "";
}

const isCount = (value: unknown): value is number =>
	typeof value === "number" && Number.isInteger(value) && value >= 0;

const isRowNumber = (value: unknown): value is number =>
	isCount(value) && value >= 1;

/** A submission with only the fields shipshape reads, each the right kind of value, or nothing when it has no Code URL. */
function cleanSubmission(value: unknown): Submission | undefined {
	if (!isRecord(value)) return undefined;
	const text = (field: unknown) =>
		typeof field === "string" ? field.slice(0, 2000) : "";
	const codeUrl = text(value.codeUrl);
	if (codeUrl === "") return undefined;
	const screenshotUrl = text(value.screenshotUrl);
	const description = text(value.description);
	const previous = text(value.previousSubmissionDate);
	const types = Array.isArray(value.types)
		? projectTypes.filter((type) => (value.types as unknown[]).includes(type))
		: [];
	return {
		codeUrl,
		playableUrl: text(value.playableUrl),
		...(screenshotUrl === "" ? {} : { screenshotUrl }),
		...(description === "" ? {} : { description }),
		...(types.length === 0 ? {} : { types }),
		...(isCalendarDate(previous) ? { previousSubmissionDate: previous } : {}),
	};
}

function cleanSummary(value: unknown): RowSummary | undefined {
	if (!isRecord(value)) return undefined;
	const { verdict, failed, warnings, waiting, unreadable } = value;
	if (
		!verdictOrder.some((one) => one === verdict) ||
		!isCount(failed) ||
		!isCount(warnings) ||
		!isCount(waiting) ||
		!isCount(unreadable)
	) {
		return undefined;
	}
	return {
		verdict: verdict as RowSummary["verdict"],
		failed,
		warnings,
		waiting,
		unreadable,
	};
}

/** The queue in what was read: rows with a Code URL and a distinct number, and a summary only for a row that is there. */
function cleanQueue(value: unknown): SavedQueue {
	if (!isRecord(value) || !Array.isArray(value.rows)) return emptyQueue;
	const rows: QueueRow[] = [];
	for (const item of value.rows.slice(0, maxQueueRows)) {
		if (!isRecord(item) || !isRowNumber(item.row)) continue;
		const submission = cleanSubmission(item.submission);
		const number = item.row;
		if (submission && !rows.some((kept) => kept.row === number)) {
			rows.push({ row: number, submission });
		}
	}
	const results: Record<string, RowSummary> = {};
	if (isRecord(value.results)) {
		for (const { row } of rows) {
			const summary = cleanSummary(value.results[String(row)]);
			if (summary) results[String(row)] = summary;
		}
	}
	const program = cleanProgram(value.program);
	return { rows, results, ...(program === "" ? {} : { program }) };
}

const isTheme = (value: unknown): value is Theme =>
	value === "system" || value === "light" || value === "dark";

/** What was read, made safe: anything missing or of the wrong shape falls back to its default, so a damaged value never breaks the app. */
export function parseSaved(text: string | null | undefined): Saved {
	if (!text) return defaultSaved;
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return defaultSaved;
	}
	if (!isRecord(value)) return defaultSaved;
	const rememberToken = value.rememberToken === true;
	return {
		theme: isTheme(value.theme) ? value.theme : "system",
		rememberToken,
		token:
			rememberToken && typeof value.token === "string"
				? value.token.slice(0, 500)
				: "",
		program: cleanProgram(value.program),
		form: cleanForm(value.form),
		answers: cleanAnswers(value.answers),
		earlier: cleanEarlier(value.earlier),
		queue: cleanQueue(value.queue),
		packs: Array.isArray(value.packs) ? value.packs.slice(0, maxPacks) : [],
	};
}

/**
 * What the person may take with them: the theme and the answers, in a file. Never the token, and
 * never the form, so a file passed to someone else holds no credential.
 */
export function exportSaved(saved: Saved): string {
	return `${JSON.stringify(
		{
			app: "shipshape",
			version: 1,
			theme: saved.theme,
			answers: saved.answers,
		},
		null,
		2,
	)}\n`;
}

/** The theme and answers of an exported file, or undefined when the text is not one. A token in the file is ignored. */
export function importSaved(
	text: string,
): Pick<Saved, "theme" | "answers"> | undefined {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return undefined;
	}
	if (!isRecord(value) || value.app !== "shipshape" || value.version !== 1)
		return undefined;
	return {
		theme: isTheme(value.theme) ? value.theme : "system",
		answers: cleanAnswers(value.answers),
	};
}

/** The browser's `localStorage`, or nothing when the browser refuses it (a private window, blocked site data). */
export function browserStorage(): KeyValueStore | undefined {
	try {
		return globalThis.localStorage ?? undefined;
	} catch {
		return undefined;
	}
}

/**
 * Reads and writes the saved data under one key. Every access is guarded: with no storage, or a
 * storage that throws, the app keeps working and simply keeps nothing.
 */
export function createPersistence(store: KeyValueStore | undefined) {
	function read(): Saved {
		try {
			return parseSaved(store?.getItem(storageKey));
		} catch {
			return defaultSaved;
		}
	}

	function write(saved: Saved): boolean {
		// The token is written only when the person asked for it to be remembered.
		const kept = saved.rememberToken ? saved : { ...saved, token: "" };
		try {
			store?.setItem(storageKey, JSON.stringify(kept));
			return store !== undefined;
		} catch {
			return false;
		}
	}

	return {
		load: read,
		/** Change some of what is kept. It reads again first, so another tab's other changes are not lost. */
		update(patch: Partial<Saved>): boolean {
			return write({ ...read(), ...patch });
		},
		/** Forget everything. */
		clear(): boolean {
			try {
				store?.removeItem(storageKey);
				return store !== undefined;
			} catch {
				return false;
			}
		},
	};
}

export type Persistence = ReturnType<typeof createPersistence>;
