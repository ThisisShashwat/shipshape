import { fireEvent, render, screen } from "@testing-library/preact";
import type { Transport } from "../fetch/transport.ts";
import { App } from "./app.tsx";
import { createApp } from "./app-state.ts";
import type { KeyValueStore } from "./storage.ts";
import { asBrowser } from "./test-support.ts";

/** The clock of the tests: a fixed moment, so reports are the same every time. */
export const clock = () => new Date("2026-12-12T12:00:00Z");

/** Render the app over a recorded transport, read as a browser reads (see `asBrowser`). Synthetic wrapper, recorded data. */
export function openApp(
	recorded: Transport,
	options: { storage?: KeyValueStore; now?: () => Date } = {},
) {
	const app = createApp({
		transport: () => asBrowser(recorded),
		now: options.now ?? clock,
		storage: options.storage,
	});
	render(<App app={app} />);
	return app;
}

export function fill(label: string, value: string) {
	fireEvent.input(screen.getByLabelText(label), { target: { value } });
}

/**
 * Fill in the recorded command line tool (pod4g/hiper) and press Check; resolves when the verdict
 * shows. `timeout` is for a test whose worker has not loaded the engine before the check starts.
 */
export async function checkHiper(timeout?: number) {
	fill("Code URL", "https://github.com/pod4g/hiper");
	fill("Playable URL", "https://www.npmjs.com/package/hiper");
	fireEvent.click(screen.getByRole("button", { name: "Check" }));
	await screen.findByRole(
		"heading",
		{ name: /^Verdict:/ },
		timeout === undefined ? undefined : { timeout },
	);
}

/** The result row of a rule on the page. */
export function rowOf(ruleId: string): HTMLElement {
	const row = [...document.querySelectorAll("[data-rule]")].find(
		(element) => element.getAttribute("data-rule") === ruleId,
	);
	if (!(row instanceof HTMLElement)) throw new Error(`no row for ${ruleId}`);
	return row;
}

/** A memory store behind the `Storage` interface, and a view of what is written. */
export function memoryStorage() {
	const values = new Map<string, string>();
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	return { store, values };
}

/** A store that refuses everything, as a browser can with blocked site data. */
export const brokenStorage: KeyValueStore = {
	getItem: () => {
		throw new Error("storage is blocked");
	},
	setItem: () => {
		throw new Error("storage is full");
	},
	removeItem: () => {
		throw new Error("storage is blocked");
	},
};
