import { describe, expect, it } from "vitest";
import {
	createPersistence,
	defaultSaved,
	exportSaved,
	importSaved,
	type KeyValueStore,
	limitProjects,
	maxEarlier,
	maxProjects,
	maxQueueRows,
	mergeAnswers,
	parseSaved,
	storageKey,
} from "./storage.ts";

/** A store that keeps its values in a map, and says what was written. */
function memoryStore(initial: Record<string, string> = {}) {
	const values = new Map(Object.entries(initial));
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	return { store, values };
}

const throwing: KeyValueStore = {
	getItem: () => {
		throw new Error("blocked");
	},
	setItem: () => {
		throw new Error("quota");
	},
	removeItem: () => {
		throw new Error("blocked");
	},
};

describe("parseSaved", () => {
	it("gives the defaults for nothing, for text that is not JSON and for JSON that is not an object", () => {
		expect(parseSaved(null)).toEqual(defaultSaved);
		expect(parseSaved("")).toEqual(defaultSaved);
		expect(parseSaved("{oops")).toEqual(defaultSaved);
		expect(parseSaved("[1,2]")).toEqual(defaultSaved);
		expect(parseSaved('"text"')).toEqual(defaultSaved);
	});

	it("keeps what is valid and drops the rest piece by piece", () => {
		const saved = parseSaved(
			JSON.stringify({
				theme: "dark",
				rememberToken: false,
				token: "ghp_secret",
				form: { codeUrl: "https://github.com/a/b", playableUrl: 5 },
				answers: {
					"github.com/a/b|": {
						"PLAY-WORKS": "yes",
						"SHOT-REPRESENTS": "maybe",
					},
					bad: "text",
					empty: {},
				},
			}),
		);
		expect(saved.theme).toBe("dark");
		expect(saved.form.codeUrl).toBe("https://github.com/a/b");
		expect(saved.form.playableUrl).toBe("");
		expect(saved.answers).toEqual({
			"github.com/a/b|": { "PLAY-WORKS": "yes" },
		});
	});

	it("keeps the date of an earlier submission only when it is a real date", () => {
		const formWith = (previousSubmissionDate: unknown) =>
			parseSaved(
				JSON.stringify({
					form: { codeUrl: "https://github.com/a/b", previousSubmissionDate },
				}),
			).form.previousSubmissionDate;
		expect(formWith("2026-11-02")).toBe("2026-11-02");
		expect(formWith("2026-02-30")).toBe("");
		expect(formWith("last week")).toBe("");
		expect(formWith(20261102)).toBe("");
		expect(formWith(undefined)).toBe("");
	});

	it("reads the token only when the person chose to remember it", () => {
		const text = (rememberToken: boolean) =>
			JSON.stringify({ rememberToken, token: "ghp_abc" });
		expect(parseSaved(text(true)).token).toBe("ghp_abc");
		expect(parseSaved(text(false)).token).toBe("");
	});

	it("keeps only the newest projects when there are too many", () => {
		const answers = Object.fromEntries(
			Array.from({ length: maxProjects + 5 }, (_, index) => [
				`project-${index}`,
				{ "PLAY-WORKS": "yes" },
			]),
		);
		const kept = Object.keys(parseSaved(JSON.stringify({ answers })).answers);
		expect(kept).toHaveLength(maxProjects);
		expect(kept[0]).toBe("project-5");
		expect(kept.at(-1)).toBe(`project-${maxProjects + 4}`);
	});
});

describe("the saved checks of earlier visits", () => {
	const snapshot = {
		at: "2026-12-14T10:00:00.000Z",
		verdict: "needs-changes",
		statuses: { "README-SETUP": "fail", "LIC-PRESENT": "pass" },
	};
	const earlierOf = (earlier: unknown) =>
		parseSaved(JSON.stringify({ earlier })).earlier;

	it("keeps the time, the verdict and the status of each rule, by project", () => {
		expect(earlierOf({ "github.com/a/b|": snapshot })).toEqual({
			"github.com/a/b|": snapshot,
		});
	});

	it("has none by default, for anything that is not a record, and drops a check piece by piece", () => {
		expect(defaultSaved.earlier).toEqual({});
		for (const bad of [null, "text", [1], 7])
			expect(earlierOf(bad)).toEqual({});
		const kept = earlierOf({
			good: snapshot,
			"no time": { ...snapshot, at: "yesterday" },
			"time not text": { ...snapshot, at: 20261214 },
			"no verdict": { ...snapshot, verdict: "fine" },
			"no statuses": { ...snapshot, statuses: [1] },
			text: "text",
			long: { ...snapshot },
		});
		expect(Object.keys(kept)).toEqual(["good", "long"]);
	});

	it("keeps a status only for a rule id of a sensible length and a known status", () => {
		const kept = earlierOf({
			p: {
				...snapshot,
				statuses: {
					"README-SETUP": "fail",
					"LIC-PRESENT": "great",
					[`${"X".repeat(65)}`]: "pass",
					"CODE-PUBLIC": 3,
					__proto__: "pass",
				},
			},
		});
		expect(kept.p?.statuses).toEqual({ "README-SETUP": "fail" });
	});

	it("keeps only the newest projects when there are too many", () => {
		const earlier = Object.fromEntries(
			Array.from({ length: maxEarlier + 4 }, (_, index) => [
				`project-${index}`,
				snapshot,
			]),
		);
		const kept = Object.keys(earlierOf(earlier));
		expect(kept).toHaveLength(maxEarlier);
		expect(kept[0]).toBe("project-4");
	});

	it("is kept between visits and never goes into the file a person takes with them", () => {
		const { store, values } = memoryStore();
		const persistence = createPersistence(store);
		persistence.update({ earlier: { "github.com/a/b|": snapshot as never } });
		expect(
			parseSaved(values.get(storageKey) ?? "").earlier["github.com/a/b|"],
		).toEqual(snapshot);
		expect(
			exportSaved({ ...defaultSaved, earlier: { p: snapshot as never } }),
		).not.toContain("README-SETUP");
	});
});

describe("the saved queue", () => {
	const summary = {
		verdict: "needs-changes",
		failed: 2,
		warnings: 1,
		waiting: 3,
		unreadable: 0,
	};
	const queueOf = (queue: unknown) =>
		parseSaved(JSON.stringify({ queue })).queue;

	it("keeps rows with only the fields shipshape reads, and the summaries of the rows that are there", () => {
		const queue = queueOf({
			rows: [
				{
					row: 2,
					submission: {
						codeUrl: "https://github.com/o/a",
						playableUrl: "https://a.example.test/",
						screenshotUrl: "https://a.example.test/s.png",
						description: "A tool.",
						types: ["cli", "not-a-type"],
						previousSubmissionDate: "2026-01-31",
						email: "someone@example.test",
						name: "A Person",
					},
				},
				{ row: 5, submission: { codeUrl: "https://github.com/o/b" } },
			],
			results: { "2": summary, "9": summary },
		});
		expect(queue.rows).toEqual([
			{
				row: 2,
				submission: {
					codeUrl: "https://github.com/o/a",
					playableUrl: "https://a.example.test/",
					screenshotUrl: "https://a.example.test/s.png",
					description: "A tool.",
					types: ["cli"],
					previousSubmissionDate: "2026-01-31",
				},
			},
			{
				row: 5,
				submission: { codeUrl: "https://github.com/o/b", playableUrl: "" },
			},
		]);
		expect(queue.results).toEqual({ "2": summary });
		expect(JSON.stringify(queue)).not.toContain("someone@example.test");
		expect(JSON.stringify(queue)).not.toContain("A Person");
	});

	it("drops a row with no Code URL, a bad or repeated number, and a damaged summary", () => {
		const queue = queueOf({
			rows: [
				{ row: 1, submission: { codeUrl: "" } },
				{ row: 0, submission: { codeUrl: "https://github.com/o/zero" } },
				{ row: 1.5, submission: { codeUrl: "https://github.com/o/half" } },
				{ row: "3", submission: { codeUrl: "https://github.com/o/text" } },
				{ row: 4, submission: { codeUrl: "https://github.com/o/four" } },
				{ row: 4, submission: { codeUrl: "https://github.com/o/again" } },
				"nonsense",
			],
			results: { "4": { ...summary, verdict: "great" } },
		});
		expect(queue.rows.map((row) => row.submission.codeUrl)).toEqual([
			"https://github.com/o/four",
		]);
		expect(queue.results).toEqual({});
	});

	it("is empty for anything that is not a queue", () => {
		for (const queue of [undefined, null, "text", [], { rows: "x" }]) {
			expect(queueOf(queue)).toEqual({ rows: [], results: {} });
		}
	});

	it("keeps no more than the most rows allowed", () => {
		const rows = Array.from({ length: maxQueueRows + 20 }, (_, index) => ({
			row: index + 1,
			submission: { codeUrl: `https://github.com/o/r${index}` },
		}));
		expect(queueOf({ rows }).rows).toHaveLength(maxQueueRows);
	});

	it("is written and read back through the persistence", () => {
		const { store } = memoryStore();
		const persistence = createPersistence(store);
		const queue = {
			rows: [
				{
					row: 1,
					submission: { codeUrl: "https://github.com/o/a", playableUrl: "" },
				},
			],
			results: { "1": { ...summary, verdict: "ready" as const } },
		};
		persistence.update({ queue });
		expect(persistence.load().queue).toEqual(queue);
	});

	it("is not in an export", () => {
		const text = exportSaved({
			...defaultSaved,
			queue: {
				rows: [
					{
						row: 1,
						submission: { codeUrl: "https://github.com/o/a", playableUrl: "" },
					},
				],
				results: {},
			},
		});
		expect(text).not.toContain("github.com/o/a");
	});
});

describe("mergeAnswers and limitProjects", () => {
	it("combines a project's answers with the newer ones winning, and puts the touched project last", () => {
		const merged = mergeAnswers(
			{
				a: { "PLAY-WORKS": "yes", "PLAY-PUBLIC": "yes" },
				b: { "PLAY-WORKS": "no" },
			},
			{ a: { "PLAY-WORKS": "no" }, c: { "PLAY-WORKS": "yes" } },
		);
		expect(merged).toEqual({
			a: { "PLAY-WORKS": "no", "PLAY-PUBLIC": "yes" },
			b: { "PLAY-WORKS": "no" },
			c: { "PLAY-WORKS": "yes" },
		});
		expect(Object.keys(merged)).toEqual(["b", "a", "c"]);
	});

	it("drops the oldest projects past the limit", () => {
		const many = Object.fromEntries(
			Array.from({ length: maxProjects + 1 }, (_, i) => [
				`p${i}`,
				{ "PLAY-WORKS": "yes" as const },
			]),
		);
		const kept = Object.keys(limitProjects(many));
		expect(kept).toHaveLength(maxProjects);
		expect(kept[0]).toBe("p1");
	});
});

describe("createPersistence", () => {
	it("writes under one key and reads it back", () => {
		const { store, values } = memoryStore();
		const persistence = createPersistence(store);
		expect(persistence.update({ theme: "light" })).toBe(true);
		expect([...values.keys()]).toEqual([storageKey]);
		expect(persistence.load().theme).toBe("light");
	});

	it("keeps other changes when it updates one part", () => {
		const { store } = memoryStore();
		const persistence = createPersistence(store);
		persistence.update({ theme: "dark" });
		persistence.update({ answers: { p: { "PLAY-WORKS": "no" } } });
		expect(persistence.load()).toMatchObject({
			theme: "dark",
			answers: { p: { "PLAY-WORKS": "no" } },
		});
	});

	it("never writes a token the person did not ask to be remembered", () => {
		const { store, values } = memoryStore();
		const persistence = createPersistence(store);
		persistence.update({ rememberToken: false, token: "ghp_secret" });
		expect(values.get(storageKey)).not.toContain("ghp_secret");
		persistence.update({ rememberToken: true, token: "ghp_secret" });
		expect(values.get(storageKey)).toContain("ghp_secret");
	});

	it("forgets everything on clear", () => {
		const { store, values } = memoryStore();
		const persistence = createPersistence(store);
		persistence.update({ theme: "dark" });
		expect(persistence.clear()).toBe(true);
		expect(values.size).toBe(0);
		expect(persistence.load()).toEqual(defaultSaved);
	});

	it("works with no storage, and with a storage that throws", () => {
		for (const store of [undefined, throwing]) {
			const persistence = createPersistence(store);
			expect(persistence.load()).toEqual(defaultSaved);
			expect(persistence.update({ theme: "dark" })).toBe(false);
			expect(persistence.clear()).toBe(false);
		}
	});

	it("does not trust a damaged value", () => {
		const { store } = memoryStore({ [storageKey]: "}{" });
		expect(createPersistence(store).load()).toEqual(defaultSaved);
	});
});

describe("exportSaved and importSaved", () => {
	const saved = {
		...defaultSaved,
		theme: "dark" as const,
		rememberToken: true,
		token: "ghp_secret",
		form: { ...defaultSaved.form, codeUrl: "https://github.com/a/b" },
		answers: { p: { "PLAY-WORKS": "yes" as const } },
	};

	it("exports the theme and the answers, and never the token or the form", () => {
		const text = exportSaved(saved);
		expect(text).not.toContain("ghp_secret");
		expect(text).not.toContain("github.com/a/b");
		expect(JSON.parse(text)).toEqual({
			app: "shipshape",
			version: 1,
			theme: "dark",
			answers: { p: { "PLAY-WORKS": "yes" } },
		});
	});

	it("imports what it exported", () => {
		expect(importSaved(exportSaved(saved))).toEqual({
			theme: "dark",
			answers: { p: { "PLAY-WORKS": "yes" } },
		});
	});

	it("ignores a token in the file", () => {
		const text = JSON.stringify({
			app: "shipshape",
			version: 1,
			token: "ghp_planted",
			answers: {},
		});
		expect(JSON.stringify(importSaved(text))).not.toContain("ghp_planted");
	});

	it("refuses text that is not an export", () => {
		expect(importSaved("nope")).toBeUndefined();
		expect(importSaved("[]")).toBeUndefined();
		expect(importSaved('{"app":"other","version":1}')).toBeUndefined();
		expect(importSaved('{"app":"shipshape","version":2}')).toBeUndefined();
	});
});
