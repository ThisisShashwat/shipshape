import type { Answers } from "../engine/run.ts";
import type { Answer } from "../model/outcome.ts";
import { type CheckForm, emptyForm } from "./check-run.ts";

/** The part of `Storage` the app uses, so a test can bring its own. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** One key holds everything the app keeps between visits. */
export const storageKey = "shipshape:v1";

/** Answers are kept for this many projects; the least recently answered are dropped. */
export const maxProjects = 200;

export type Theme = "system" | "light" | "dark";

/** Everything kept between visits. The token is here only when the person asked for it to be remembered. */
export type Saved = {
	theme: Theme;
	rememberToken: boolean;
	token: string;
	form: CheckForm;
	/** The answers to assisted questions, by project and then by rule id. */
	answers: Record<string, Answers>;
};

export const defaultSaved: Saved = {
	theme: "system",
	rememberToken: false,
	token: "",
	form: emptyForm,
	answers: {},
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

function cleanForm(value: unknown): CheckForm {
	if (!isRecord(value)) return emptyForm;
	const text = (field: unknown) =>
		typeof field === "string" ? field.slice(0, 2000) : "";
	return {
		codeUrl: text(value.codeUrl),
		playableUrl: text(value.playableUrl),
		screenshotUrl: text(value.screenshotUrl),
		description: text(value.description),
		type: "",
	};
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
		form: cleanForm(value.form),
		answers: cleanAnswers(value.answers),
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
