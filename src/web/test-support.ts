import { effect, type ReadonlySignal } from "@preact/signals";
import type { Transport } from "../fetch/transport.ts";

/**
 * Settles when the check a store started (`queue.open` does) is no longer running. The store's own
 * `run` returns at once while a check is in flight, so a test that awaits it only waits as many
 * ticks as it happens to take for the check to start reading.
 */
export async function untilNotRunning(
	state: ReadonlySignal<{ status: string }>,
): Promise<void> {
	let stop = () => {};
	await new Promise<void>((resolve) => {
		stop = effect(() => {
			if (state.value.status !== "running") resolve();
		});
	});
	stop();
}

/**
 * Holds the first request a transport is asked for until `release` is called, so that a test can act
 * (press Pause, say) while a row is being checked, with no timing involved. `firstAsked` settles
 * when that request has been made.
 */
export function holdFirstRequest(transport: Transport): {
	firstAsked: Promise<void>;
	release: () => void;
} {
	const get = transport.get.bind(transport);
	let asked = () => {};
	let release = () => {};
	const firstAsked = new Promise<void>((resolve) => {
		asked = resolve;
	});
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	let first = true;
	transport.get = async (url, options) => {
		if (first) {
			first = false;
			asked();
			await held;
		}
		return get(url, options);
	};
	return { firstAsked, release: () => release() };
}

/** The hosts a browser may read whatever the page's origin: they answer every origin. */
const open = new Set(["api.github.com", "raw.githubusercontent.com"]);

const isOpen = (url: string) => open.has(new URL(url).hostname);

/**
 * A transport that reads like a browser does, over another one (a recorded one in the tests): GitHub
 * is read as it is, any other site answers a probe without letting the page read the answer, and
 * cannot be read. Synthetic: a real browser's rules are tried in the end-to-end tests.
 */
export function asBrowser(inner: Transport): Transport {
	return {
		kind: "browser",
		get: async (url, options) =>
			isOpen(url)
				? inner.get(url, options)
				: { readable: false, why: { reason: "browser-cors" } },
		probe: async (url, options) =>
			isOpen(url)
				? inner.probe(url, options)
				: {
						readable: false,
						why: { reason: "browser-cors" },
						answered: true,
						timing: { firstByteMs: 80, totalMs: 80 },
					},
		// An img element shows a picture from any site, and reports only its size (made up here).
		loadImage: async (url, options) =>
			isOpen(url)
				? inner.loadImage(url, options)
				: { kind: "loaded", width: 1280, height: 720 },
	};
}
