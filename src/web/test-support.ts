import type { Transport } from "../fetch/transport.ts";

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
		loadImage: async (url) =>
			isOpen(url)
				? inner.loadImage(url)
				: { kind: "loaded", width: 1280, height: 720 },
	};
}
