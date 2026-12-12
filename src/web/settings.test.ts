import { describe, expect, it } from "vitest";
import { createSettings } from "./settings.ts";
import {
	createPersistence,
	defaultSaved,
	type KeyValueStore,
	storageKey,
} from "./storage.ts";

function setup(initial: Record<string, string> = {}) {
	const values = new Map(Object.entries(initial));
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	const persistence = createPersistence(store);
	const settings = createSettings(persistence, persistence.load());
	return { persistence, settings, values };
}

describe("createSettings", () => {
	it("starts from what was saved", () => {
		const { settings } = setup({
			[storageKey]: JSON.stringify({
				theme: "dark",
				rememberToken: true,
				token: "ghp_kept",
			}),
		});
		expect(settings.theme.value).toBe("dark");
		expect(settings.token.value).toBe("ghp_kept");
		expect(settings.rememberToken.value).toBe(true);
	});

	it("keeps a token in memory only, until the person asks to remember it", () => {
		const { settings, values } = setup();
		settings.setToken("  ghp_new \n");
		expect(settings.token.value).toBe("ghp_new");
		expect(values.get(storageKey) ?? "").not.toContain("ghp_new");
		settings.setRemember(true);
		expect(values.get(storageKey)).toContain("ghp_new");
	});

	it("stops writing the token when remembering is switched off", () => {
		const { settings, values } = setup();
		settings.setToken("ghp_new");
		settings.setRemember(true);
		settings.setRemember(false);
		expect(values.get(storageKey)).not.toContain("ghp_new");
		// It is still in memory for this visit.
		expect(settings.token.value).toBe("ghp_new");
	});

	it("forgets the token from memory and from storage", () => {
		const { settings, persistence } = setup();
		settings.setToken("ghp_new");
		settings.setRemember(true);
		settings.forgetToken();
		expect(settings.token.value).toBe("");
		expect(settings.rememberToken.value).toBe(false);
		expect(persistence.load()).toMatchObject({
			token: "",
			rememberToken: false,
		});
	});

	it("saves the theme", () => {
		const { settings, persistence } = setup();
		settings.setTheme("light");
		expect(settings.theme.value).toBe("light");
		expect(persistence.load().theme).toBe("light");
	});

	it("resets to the defaults without touching storage", () => {
		const { settings, values } = setup();
		settings.setTheme("dark");
		const before = values.get(storageKey);
		settings.reset();
		expect(settings.theme.value).toBe(defaultSaved.theme);
		expect(settings.token.value).toBe("");
		expect(values.get(storageKey)).toBe(before);
	});
});
