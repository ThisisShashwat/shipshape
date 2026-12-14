import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { compareChecks } from "../report/since.ts";
import { emptyForm, submissionKey, submissionOf } from "./check-run.ts";
import {
	createPersistence,
	type KeyValueStore,
	maxEarlier,
	storageKey,
} from "./storage.ts";
import { createCheckStore } from "./store.ts";

// What a check of a project that was checked before says changed: the store keeps the last check of
// each project (its time, verdict and each rule's status) between visits, and compares.

const hiper = {
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
};
const key = (project: typeof hiper) =>
	submissionKey(submissionOf({ ...emptyForm, ...project }));

function memory() {
	const values = new Map<string, string>();
	const store: KeyValueStore = {
		getItem: (name) => values.get(name) ?? null,
		setItem: (name, value) => void values.set(name, value),
		removeItem: (name) => void values.delete(name),
	};
	return { values, store };
}

async function visit(storage: KeyValueStore, at: string) {
	const transport = await loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
	const persistence = createPersistence(storage);
	const store = createCheckStore(transport, {
		now: () => new Date(at),
		persistence,
		saved: persistence.load(),
	});
	store.form.value = { ...store.form.value, ...hiper };
	return { store, persistence };
}

const savedEarlier = (values: Map<string, string>) =>
	JSON.parse(values.get(storageKey) ?? "{}").earlier as Record<
		string,
		{ at: string; verdict: string; statuses: Record<string, string> }
	>;

describe("what a check says changed since the last check of the project", () => {
	it("says nothing the first time, and keeps the check", async () => {
		const { values, store: storage } = memory();
		const { store } = await visit(storage, "2026-12-14T10:00:00Z");
		await store.run();
		expect(store.since.value).toBeUndefined();
		const [kept] = Object.values(savedEarlier(values));
		expect(kept?.at).toBe("2026-12-14T10:00:00.000Z");
		expect(Object.keys(kept?.statuses ?? {}).length).toBeGreaterThan(50);
	});

	it("compares a second check with the first, in the same visit", async () => {
		const { store: storage } = memory();
		const { store } = await visit(storage, "2026-12-14T10:00:00Z");
		await store.run();
		await store.run();
		const since = store.since.value;
		expect(since?.was.at).toBe("2026-12-14T10:00:00.000Z");
		expect(since && compareChecks(since.was, since.now)).toMatchObject({
			fixed: [],
			worse: [],
			changed: [],
		});
	});

	it("compares with the check of an earlier visit, and names the rules that now pass", async () => {
		const { values, store: storage } = memory();
		const first = await visit(storage, "2026-12-14T10:00:00Z");
		await first.store.run();
		// The last visit found one rule failing that passes now.
		const saved = JSON.parse(values.get(storageKey) ?? "{}");
		const statuses = saved.earlier[key(hiper)].statuses as Record<
			string,
			string
		>;
		const rule = Object.keys(statuses).find((id) => statuses[id] === "pass");
		if (rule === undefined) throw new Error("no rule passes");
		statuses[rule] = "fail";
		saved.earlier[key(hiper)].verdict = "needs-changes";
		values.set(storageKey, JSON.stringify(saved));

		const later = await visit(storage, "2026-12-15T09:00:00Z");
		await later.store.run();
		const since = later.store.since.value;
		expect(since?.was.at).toBe("2026-12-14T10:00:00.000Z");
		expect(since?.now.at).toBe("2026-12-15T09:00:00.000Z");
		expect(since && compareChecks(since.was, since.now)).toMatchObject({
			fixed: [rule],
			worse: [],
		});
		// The check just made is what the next one is compared with.
		expect(savedEarlier(values)[key(hiper)]?.at).toBe(
			"2026-12-15T09:00:00.000Z",
		);
	});

	it("says nothing for another project", async () => {
		const { store: storage } = memory();
		const { store } = await visit(storage, "2026-12-14T10:00:00Z");
		await store.run();
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/other",
		};
		await store.run();
		expect(store.since.value).toBeUndefined();
	});

	it("keeps the time of the check when the report is judged again with an answer, so the next check is not told about the answer", async () => {
		const { values, store: storage } = memory();
		const { store } = await visit(storage, "2026-12-14T10:00:00Z");
		await store.run();
		const done = store.state.value;
		const question =
			done.status === "done"
				? done.report.results.find((r) => r.review?.kind === "question")
				: undefined;
		if (question === undefined) throw new Error("no question waits");
		const before = savedEarlier(values)[key(hiper)];
		store.answer(question.ruleId, "yes");
		const after = savedEarlier(values)[key(hiper)];
		expect(after?.at).toBe(before?.at);
		expect(before?.statuses[question.ruleId]).toBe("review");
		expect(after?.statuses[question.ruleId]).toBe("pass");
		await store.run();
		const since = store.since.value;
		expect(since && compareChecks(since.was, since.now).changed).toEqual([]);
	});

	it("is cleared by showing a result that is already known, by a link and by starting over", async () => {
		const { values, store: storage } = memory();
		const { store } = await visit(storage, "2026-12-14T10:00:00Z");
		await store.run();
		await store.run();
		expect(store.since.value).toBeDefined();
		store.fill({ ...store.form.value });
		expect(store.since.value).toBeUndefined();
		await store.run();
		expect(store.since.value).toBeDefined();
		store.reset();
		expect(store.since.value).toBeUndefined();
		await store.run();
		expect(store.since.value).toBeUndefined();
		expect(Object.keys(savedEarlier(values))).toHaveLength(1);
	});

	it("keeps the last check of only the newest projects", async () => {
		const { values, store: storage } = memory();
		const old = {
			at: "2026-12-01T10:00:00.000Z",
			verdict: "ready",
			statuses: { "README-PRESENT": "pass" },
		};
		createPersistence(storage).update({
			earlier: Object.fromEntries(
				Array.from({ length: maxEarlier }, (_, at) => [`seed-${at}`, old]),
			) as never,
		});
		const { store } = await visit(storage, "2026-12-14T10:00:00Z");
		await store.run();
		const kept = Object.keys(savedEarlier(values));
		expect(kept).toHaveLength(maxEarlier);
		expect(kept[0]).toBe("seed-1");
		expect(kept.at(-1)).toBe(key(hiper));
	});

	it("works with no storage at all", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const store = createCheckStore(transport);
		store.form.value = { ...store.form.value, ...hiper };
		await store.run();
		await store.run();
		expect(store.since.value).toBeDefined();
	});
});
