import type { Why } from "../model/fact.ts";
import { headerMap, isGithubApi, readBody } from "./response.ts";
import {
	bodyOf,
	defaultMaxBytes,
	defaultTimeoutMs,
	type GetOptions,
	type GetResult,
	type HeaderMap,
	type ImageOptions,
	type ImageResult,
	type ProbeOptions,
	type ProbeResult,
	type Transport,
	whyFromError,
} from "./transport.ts";

export type BrowserTransportOptions = {
	/**
	 * A GitHub token, or a function that gives the current one (asked at each request, so a token
	 * the person sets or forgets takes effect at once). It is sent to `api.github.com` and to no other host.
	 */
	token?: string | (() => string | undefined);
	/** Replaces the global `fetch` (tests). */
	fetch?: typeof fetch;
	/** The protocol of the page the app runs on, to tell mixed content apart. Default: the page's own. */
	pageProtocol?: string;
	/** Whether the browser is offline. Default: `navigator.onLine`. */
	offline?: () => boolean;
	/** Loads a picture and gives its size. Default: an `img` element. */
	loadPicture?: (
		url: string,
		timeoutMs: number,
	) => Promise<{ width: number; height: number }>;
	/** The clock in milliseconds, for the timings and the pace of requests (tests). Default: `performance.now`. */
	now?: () => number;
	/** Waits that many milliseconds (tests). Default: a timer. */
	sleep?: (ms: number) => Promise<void>;
};

/**
 * Hosts where every address measured in a real Chromium could be read (`src/catalogue/cors.ts`, which
 * this layer may not import: `src/web/cors-hosts.test.ts` keeps the two in step): a request to them
 * that fails is a network failure, not a browser limit.
 */
const corsOpenHosts: readonly string[] = [
	"api.github.com",
	"raw.githubusercontent.com",
	"registry.npmjs.org",
	"pypi.org",
	"crates.io",
	"api.modrinth.com",
	"addons.mozilla.org",
	"itunes.apple.com",
];

/**
 * Hosts that refuse a client that asks too fast (`src/catalogue/cors.ts` has the measurements). Their
 * refusal carries no CORS header, so a browser sees only a failed request and the answer is lost; a
 * queue of checks, one after another, is fast enough to meet it. A request to one of them leaves at
 * once while no more than `burst` have left within `burst * gapMs` (one check's worth), and after
 * that one leaves every `gapMs`.
 */
const pacedHosts: readonly { host: string; gapMs: number; burst: number }[] = [
	{ host: "itch.io", gapMs: 1000, burst: 3 },
];

const mixedContent: Why = { reason: "browser-mixed-content" };

/** An `img` element, which loads from any origin and reports only success and size. */
function loadPictureInElement(
	url: string,
	timeoutMs: number,
): Promise<{ width: number; height: number }> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		const timer = setTimeout(() => {
			image.src = "";
			reject(new DOMException("the picture took too long", "TimeoutError"));
		}, timeoutMs);
		image.onload = () => {
			clearTimeout(timer);
			resolve({ width: image.naturalWidth, height: image.naturalHeight });
		};
		image.onerror = () => {
			clearTimeout(timer);
			reject(new Error("the picture did not load"));
		};
		image.referrerPolicy = "no-referrer";
		image.src = url;
	});
}

/**
 * The transport of the web app. A browser may read a cross-origin answer only when the site allows
 * it, so most of what the command line learns about another site is not readable here, and each
 * such case comes back as a value that says so, never as a guess. It cannot see redirects (the
 * browser follows them and reports the final address), set `User-Agent`, or read the bytes of a
 * picture, only its size.
 */
export function browserTransport(
	options: BrowserTransportOptions = {},
): Transport {
	const fetchIt = options.fetch ?? fetch;
	const now = options.now ?? (() => performance.now());
	const sleep =
		options.sleep ??
		((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
	/** When the next request to each paced host is due, as a time of `now`. */
	const due = new Map<string, number>();
	const pageProtocol = options.pageProtocol ?? globalThis.location?.protocol;
	const offline =
		options.offline ?? (() => globalThis.navigator?.onLine === false);
	const loadPicture = options.loadPicture ?? loadPictureInElement;

	/** An http address cannot be fetched from an https page. */
	const isMixedContent = (url: string) =>
		pageProtocol === "https:" && new URL(url).protocol === "http:";

	function requestHeaders(url: string, extra: HeaderMap = {}): HeaderMap {
		const headers: HeaderMap = {};
		for (const [name, value] of Object.entries(extra)) {
			if (name.toLowerCase() !== "authorization")
				headers[name.toLowerCase()] = value;
		}
		const token =
			typeof options.token === "function" ? options.token() : options.token;
		if (token && isGithubApi(url)) headers.authorization = `Bearer ${token}`;
		return headers;
	}

	/** Waits until a paced host may be asked again (the generic cell rate algorithm: a burst, then one every gap). */
	async function keepPace(url: string): Promise<void> {
		const { hostname } = new URL(url);
		const rule = pacedHosts.find(
			({ host }) => hostname === host || hostname.endsWith(`.${host}`),
		);
		if (rule === undefined) return;
		const at = now();
		const mine = Math.max(due.get(rule.host) ?? 0, at);
		due.set(rule.host, mine + rule.gapMs);
		const wait = mine - at - (rule.burst - 1) * rule.gapMs;
		if (wait > 0) await sleep(wait);
	}

	/** The request itself, once its host's pace allows it; its time limit starts when it leaves. */
	async function send(
		url: string,
		init: RequestInit,
		timeoutMs: number,
	): Promise<Response> {
		await keepPace(url);
		return fetchIt(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
	}

	/** What a failed `fetch` means: a browser only says that it failed, so say what is most likely. */
	function whyFailed(url: string, error: unknown): Why {
		if (!(error instanceof TypeError)) return whyFromError(error);
		if (offline()) {
			return { reason: "network", detail: "the browser is offline" };
		}
		if (corsOpenHosts.includes(new URL(url).hostname)) {
			return {
				reason: "network",
				detail:
					"the request failed: the browser is offline, or something blocked it",
			};
		}
		return { reason: "browser-cors" };
	}

	return {
		kind: "browser",

		async get(url: string, getOptions: GetOptions = {}): Promise<GetResult> {
			if (isMixedContent(url)) return { readable: false, why: mixedContent };
			const started = now();
			try {
				const response = await send(
					url,
					{ mode: "cors", headers: requestHeaders(url, getOptions.headers) },
					getOptions.timeoutMs ?? defaultTimeoutMs,
				);
				const firstByteMs = now() - started;
				const { bytes, truncated } = await readBody(
					response,
					getOptions.maxBytes ?? defaultMaxBytes,
				);
				return {
					readable: true,
					url: response.url || url,
					status: response.status,
					headers: headerMap(response.headers),
					...bodyOf(bytes, getOptions),
					truncated,
					redirects: [],
					timing: { firstByteMs, totalMs: now() - started },
				};
			} catch (error) {
				return { readable: false, why: whyFailed(url, error) };
			}
		},

		async probe(
			url: string,
			probeOptions: ProbeOptions = {},
		): Promise<ProbeResult> {
			if (isMixedContent(url)) {
				return { readable: false, why: mixedContent, answered: false };
			}
			const timeout = probeOptions.timeoutMs ?? defaultTimeoutMs;
			const started = now();
			try {
				const response = await send(
					url,
					{ mode: "cors", headers: requestHeaders(url) },
					timeout,
				);
				const firstByteMs = now() - started;
				await response.body?.cancel();
				return {
					readable: true,
					url: response.url || url,
					status: response.status,
					headers: headerMap(response.headers),
					redirects: [],
					timing: { firstByteMs, totalMs: now() - started },
				};
			} catch (error) {
				if (!(error instanceof TypeError)) {
					return { readable: false, why: whyFromError(error), answered: false };
				}
				return askWithoutCors(url, timeout);
			}
		},

		async loadImage(
			url: string,
			imageOptions: ImageOptions = {},
		): Promise<ImageResult> {
			if (isMixedContent(url)) return { kind: "failed", why: mixedContent };
			try {
				const { width, height } = await loadPicture(
					url,
					imageOptions.timeoutMs ?? defaultTimeoutMs,
				);
				return { kind: "loaded", width, height };
			} catch (error) {
				return { kind: "failed", why: whyFromError(error) };
			}
		},
	};

	/**
	 * Neither way of asking got through. Offline says so; otherwise a browser cannot tell a site that
	 * is down from one that refuses its requests (some send headers that block even an opaque one).
	 */
	function unreachable(): Why {
		return offline()
			? { reason: "network", detail: "the browser is offline" }
			: { reason: "browser-unreachable" };
	}

	/**
	 * The one retry: a `no-cors` request resolves for any site that answered, with nothing readable
	 * in it. It tells a site that is up but refuses browsers from one that did not answer at all.
	 */
	async function askWithoutCors(
		url: string,
		timeoutMs: number,
	): Promise<ProbeResult> {
		const started = now();
		try {
			await send(url, { mode: "no-cors" }, timeoutMs);
			const elapsed = now() - started;
			return {
				readable: false,
				why: { reason: "browser-cors" },
				answered: true,
				timing: { firstByteMs: elapsed, totalMs: elapsed },
			};
		} catch (error) {
			return {
				readable: false,
				why: error instanceof TypeError ? unreachable() : whyFromError(error),
				answered: false,
			};
		}
	}
}
