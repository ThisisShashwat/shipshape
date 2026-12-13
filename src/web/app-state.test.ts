import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { createApp } from "./app-state.ts";
import { type KeyValueStore, storageKey } from "./storage.ts";
import { asBrowser } from "./test-support.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

function memoryStore() {
	const values = new Map<string, string>();
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	return { store, values };
}

async function appOver(store?: KeyValueStore) {
	const recorded = await loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
	const tokens: (string | undefined)[] = [];
	const app = createApp({
		storage: store,
		now: clock,
		transport: (token) => {
			tokens.push(token());
			return asBrowser(recorded);
		},
	});
	return { app, tokens };
}

describe("createApp", () => {
	it("starts blank when nothing was kept", async () => {
		const { app } = await appOver();
		expect(app.settings.theme.value).toBe("system");
		expect(app.check.form.value.codeUrl).toBe("");
		expect(app.check.state.value).toEqual({ status: "idle" });
	});

	it("gives the transport the current token, empty as undefined", async () => {
		const recorded = await loadFixtures([fixtureFolder("pod4g__hiper")]);
		let asked: () => string | undefined = () => "unset";
		const app = createApp({
			transport: (token) => {
				asked = token;
				return asBrowser(recorded);
			},
		});
		expect(asked()).toBeUndefined();
		app.settings.setToken("ghp_x");
		expect(asked()).toBe("ghp_x");
		app.settings.forgetToken();
		expect(asked()).toBeUndefined();
	});

	it("starts from what a visit before kept", async () => {
		const { store } = memoryStore();
		const before = await appOver(store);
		before.app.settings.setTheme("dark");
		before.app.check.form.value = {
			...before.app.check.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await before.app.check.run();
		before.app.check.answer("PLAY-WORKS", "yes");

		const after = await appOver(store);
		expect(after.app.settings.theme.value).toBe("dark");
		expect(after.app.check.form.value.codeUrl).toBe(
			"https://github.com/pod4g/hiper",
		);
		expect(Object.values(after.app.check.answers.value)).toEqual([
			{ "PLAY-WORKS": "yes" },
		]);
	});

	it("exports the theme and the answers, and takes them in again", async () => {
		const { app } = await appOver();
		app.check.form.value = {
			...app.check.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await app.check.run();
		app.check.answer("PLAY-WORKS", "yes");
		app.settings.setTheme("light");
		const text = app.exportData();

		const other = await appOver();
		expect(other.app.importData(text)).toEqual({ projects: 1 });
		expect(other.app.settings.theme.value).toBe("light");
		expect(other.app.check.answers.value).toEqual(app.check.answers.value);
	});

	it("says a text that is not an export is not one, and changes nothing", async () => {
		const { app } = await appOver();
		expect(app.importData("not json")).toBeUndefined();
		expect(app.settings.theme.value).toBe("system");
	});

	it("never exports the token or the form", async () => {
		const { store } = memoryStore();
		const { app } = await appOver(store);
		app.settings.setToken("ghp_secret");
		app.settings.setRemember(true);
		app.check.form.value = {
			...app.check.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await app.check.run();
		const text = app.exportData();
		expect(text).not.toContain("ghp_secret");
		expect(text).not.toContain("pod4g/hiper");
	});

	it("clears everything: memory and storage", async () => {
		const { store, values } = memoryStore();
		const { app } = await appOver(store);
		app.settings.setTheme("dark");
		app.settings.setToken("ghp_secret");
		app.settings.setRemember(true);
		app.check.form.value = {
			...app.check.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await app.check.run();
		app.check.answer("PLAY-WORKS", "yes");
		const queue = await app.queue.load();
		queue.read("Code URL\nhttps://github.com/pod4g/hiper");
		queue.accept();
		expect(values.get(storageKey)).toContain("pod4g/hiper");
		expect(values.has(storageKey)).toBe(true);

		app.clearEverything();
		expect(values.has(storageKey)).toBe(false);
		expect(queue.rows.value).toEqual([]);
		expect(app.settings.theme.value).toBe("system");
		expect(app.settings.token.value).toBe("");
		expect(app.check.state.value).toEqual({ status: "idle" });
		expect(app.check.answers.value).toEqual({});
	});
});

describe("the queue of an app", () => {
	const rows = "Code URL\nhttps://github.com/pod4g/hiper";

	it("is made when first asked for, once", async () => {
		const { app } = await appOver();
		expect(app.queue.loaded()).toBeUndefined();
		const queue = await app.queue.load();
		expect(app.queue.loaded()).toBe(queue);
		expect(await app.queue.load()).toBe(queue);
	});

	it("holds the rows kept from an earlier visit once it is loaded", async () => {
		const { store } = memoryStore();
		const first = await (await appOver(store)).app.queue.load();
		first.read(rows);
		first.accept();

		const second = await (await appOver(store)).app.queue.load();
		expect(second.rows.value.map((row) => row.submission.codeUrl)).toEqual([
			"https://github.com/pod4g/hiper",
		]);
	});

	it("does not bring old rows back when everything was cleared before it was loaded", async () => {
		const { store, values } = memoryStore();
		const first = await (await appOver(store)).app.queue.load();
		first.read(rows);
		first.accept();

		const { app } = await appOver(store);
		app.clearEverything();
		expect(values.has(storageKey)).toBe(false);
		expect((await app.queue.load()).rows.value).toEqual([]);
	});
});
