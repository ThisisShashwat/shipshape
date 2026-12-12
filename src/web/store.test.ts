import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { createPersistence, type Saved } from "./storage.ts";
import { createCheckStore } from "./store.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

async function recordedTransport() {
	return loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
}

const hiper = {
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
};

/** A store over the recorded project, with a memory store behind its persistence. */
async function storeWithMemory(saved?: Pick<Saved, "form" | "answers">) {
	const values = new Map<string, string>();
	const persistence = createPersistence({
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	});
	const transport = await recordedTransport();
	const store = createCheckStore(transport, {
		now: clock,
		persistence,
		...(saved ? { saved } : {}),
	});
	store.form.value = { ...store.form.value, ...hiper };
	return { store, transport, persistence, values };
}

const resultOf = (store: ReturnType<typeof createCheckStore>, id: string) => {
	const state = store.state.value;
	if (state.status !== "done") throw new Error("the check did not finish");
	return state.report.results.find((result) => result.ruleId === id);
};

describe("checking again", () => {
	const github = (urls: string[]) =>
		urls.filter(
			(url) =>
				url.startsWith("https://api.github.com/") ||
				url.startsWith("https://raw.githubusercontent.com/"),
		);

	it("changing the project type costs the one request the type needs; checking the same form again reads the repository again", async () => {
		const { store, transport } = await storeWithMemory();
		store.form.value = { ...store.form.value, type: "web-app" };
		await store.run();
		const afterFirst = github(transport.requested).length;
		store.form.value = { ...store.form.value, type: "cli" };
		await store.run();
		expect(github(transport.requested).slice(afterFirst)).toEqual([
			"https://api.github.com/repos/pod4g/hiper/releases?per_page=100",
		]);
		const afterChange = github(transport.requested).length;
		await store.run();
		expect(github(transport.requested).length - afterChange).toBeGreaterThan(1);
	});
});

describe("answering the questions", () => {
	it("changes the report and asks nothing again", async () => {
		const { store, transport } = await storeWithMemory();
		await store.run();
		expect(resultOf(store, "PLAY-WORKS")?.status).toBe("review");
		const asked = transport.requested.length;
		store.answer("PLAY-WORKS", "yes");
		expect(resultOf(store, "PLAY-WORKS")).toMatchObject({
			status: "pass",
			answer: "yes",
		});
		store.answer("PLAY-WORKS", "no");
		expect(resultOf(store, "PLAY-WORKS")?.status).toBe("fail");
		expect(transport.requested).toHaveLength(asked);
	});

	it("takes an answer back", async () => {
		const { store } = await storeWithMemory();
		await store.run();
		store.answer("PLAY-WORKS", "yes");
		store.answer("PLAY-WORKS", undefined);
		expect(resultOf(store, "PLAY-WORKS")?.status).toBe("review");
		expect(store.answers.value).toEqual({});
	});

	it("does nothing before a check has finished", async () => {
		const { store, values } = await storeWithMemory();
		store.answer("PLAY-WORKS", "yes");
		expect(store.state.value).toEqual({ status: "idle" });
		expect(store.answers.value).toEqual({});
		expect(values.size).toBe(0);
	});

	it("keeps the answers and the form, and applies the answers to the next check of the project", async () => {
		const first = await storeWithMemory();
		await first.store.run();
		first.store.answer("PLAY-WORKS", "yes");
		first.store.answer("PLAY-PUBLIC", "na");

		// A new visit: the same storage, a new store.
		const saved = first.persistence.load();
		expect(saved.form).toMatchObject(hiper);
		const second = createCheckStore(await recordedTransport(), {
			now: clock,
			persistence: first.persistence,
			saved,
		});
		expect(second.form.value).toMatchObject(hiper);
		await second.run();
		expect(resultOf(second, "PLAY-WORKS")).toMatchObject({
			status: "pass",
			answer: "yes",
		});
		expect(resultOf(second, "PLAY-PUBLIC")?.status).toBe("na");
	});

	it("does not apply the answers of one project to another", async () => {
		const { store } = await storeWithMemory();
		await store.run();
		store.answer("PLAY-WORKS", "yes");
		store.form.value = { ...store.form.value, playableUrl: "" };
		await store.run();
		expect(resultOf(store, "PLAY-WORKS")?.answer).toBeUndefined();
	});

	it("adds answers from an export, which win over the ones kept", async () => {
		const { store } = await storeWithMemory();
		await store.run();
		store.answer("PLAY-WORKS", "yes");
		const key = Object.keys(store.answers.value)[0] ?? "";
		store.importAnswers({
			[key]: { "PLAY-WORKS": "no", "PLAY-PUBLIC": "yes" },
			"github.com/other/project||": { "PLAY-WORKS": "yes" },
		});
		expect(resultOf(store, "PLAY-WORKS")?.status).toBe("fail");
		expect(resultOf(store, "PLAY-PUBLIC")?.status).toBe("pass");
		expect(Object.keys(store.answers.value)).toHaveLength(2);
	});

	it("shows a result that is already known, with the answers kept for it, and asks nothing", async () => {
		const first = await storeWithMemory();
		await first.store.run();
		first.store.answer("PLAY-WORKS", "yes");
		const done = first.store.state.value;
		if (done.status !== "done") throw new Error("the check did not finish");

		const second = await storeWithMemory({
			form: first.store.form.value,
			answers: first.store.answers.value,
		});
		const asked = second.transport.requested.length;
		second.store.show(
			{ codeUrl: "https://github.com/pod4g/other", playableUrl: "" },
			undefined,
		);
		expect(second.store.form.value.codeUrl).toBe(
			"https://github.com/pod4g/other",
		);
		expect(second.store.state.value).toEqual({ status: "idle" });

		second.store.show(done.submission, {
			facts: done.facts,
			report: done.report,
		});
		expect(resultOf(second.store, "PLAY-WORKS")).toMatchObject({
			status: "pass",
			answer: "yes",
		});
		expect(second.store.form.value.codeUrl).toBe(done.submission.codeUrl);
		expect(second.transport.requested).toHaveLength(asked);
	});

	it("goes back to a blank page on reset", async () => {
		const { store } = await storeWithMemory();
		await store.run();
		store.answer("PLAY-WORKS", "yes");
		store.reset();
		expect(store.state.value).toEqual({ status: "idle" });
		expect(store.form.value.codeUrl).toBe("");
		expect(store.answers.value).toEqual({});
	});

	it("still works when storage refuses every write", async () => {
		const transport = await recordedTransport();
		const store = createCheckStore(transport, {
			now: clock,
			persistence: createPersistence({
				getItem: () => {
					throw new Error("blocked");
				},
				setItem: () => {
					throw new Error("quota");
				},
				removeItem: () => {
					throw new Error("blocked");
				},
			}),
		});
		store.form.value = { ...store.form.value, ...hiper };
		await store.run();
		store.answer("PLAY-WORKS", "yes");
		expect(resultOf(store, "PLAY-WORKS")?.status).toBe("pass");
	});
});

describe("createCheckStore", () => {
	it("starts idle with an empty form", async () => {
		const store = createCheckStore(await recordedTransport());
		expect(store.state.value).toEqual({ status: "idle" });
		expect(store.form.value.codeUrl).toBe("");
	});

	it("runs the form: running while it works, done with the report after", async () => {
		const store = createCheckStore(await recordedTransport(), { now: clock });
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
			playableUrl: "https://www.npmjs.com/package/hiper",
		};
		const seen: string[] = [];
		store.state.subscribe((state) => seen.push(state.status));
		await store.run();
		expect(seen).toEqual(["idle", "running", "done"]);
		const state = store.state.value;
		expect(state.status === "done" && state.report.submission.codeUrl).toBe(
			"https://github.com/pod4g/hiper",
		);
	});

	it("does not start a second check while one is running", async () => {
		const transport = await recordedTransport();
		const store = createCheckStore(transport, { now: clock });
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await Promise.all([store.run(), store.run()]);
		// One check asks GitHub for at most seven things and the fixture has them once each.
		const repoRequests = transport.requested.filter((url) =>
			url.endsWith("/repos/pod4g/hiper"),
		);
		expect(repoRequests).toHaveLength(1);
	});

	it("checks again with what is in the form now", async () => {
		const store = createCheckStore(await recordedTransport(), { now: clock });
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await store.run();
		store.form.value = { ...store.form.value, type: "cli" };
		await store.run();
		const state = store.state.value;
		expect(state.status === "done" && state.report.types).toMatchObject({
			chosen: ["cli"],
			overridden: true,
		});
	});
});
