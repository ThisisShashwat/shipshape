import pkg from "../../package.json" with { type: "json" };
import type { Why } from "../model/fact.ts";
import {
	defaultMaxBytes,
	defaultTimeoutMs,
	type GetOptions,
	type GetResult,
	type HeaderMap,
	type ImageResult,
	maxImageBytes,
	maxRedirects,
	type ProbeOptions,
	type ProbeResult,
	type Redirect,
	type Transport,
	whyFromError,
	whyFromStatus,
} from "./transport.ts";

export type NodeTransportOptions = {
	/** Sent as `User-Agent`. Default: `shipshape/<version>`. */
	userAgent?: string;
	/** A GitHub token. It is sent to `api.github.com` and to no other host, redirects included. */
	token?: string;
	/**
	 * Says which hosts must not be asked, for the first address and for every redirect. The command
	 * line passes `isNonPublicHost`, so a link in a submission cannot send shipshape into the
	 * reader's own network (a redirect to `localhost` or a private address is not followed).
	 */
	refuseHost?: (host: string) => boolean;
	/** Replaces the global `fetch` (tests). */
	fetch?: typeof fetch;
};

type Hop = {
	response: Response;
	url: string;
	redirects: Redirect[];
	firstByteMs: number;
};

type Fetched = { hop: Hop } | { why: Why };

/** The transport of the command line: no cross-origin rules, so every status, header and body is readable. */
export function nodeTransport(options: NodeTransportOptions = {}): Transport {
	const send = options.fetch ?? fetch;
	const userAgent = options.userAgent ?? `shipshape/${pkg.version}`;

	function requestHeaders(url: string, extra: HeaderMap = {}): HeaderMap {
		const headers: HeaderMap = { "user-agent": userAgent };
		for (const [name, value] of Object.entries(extra)) {
			if (name.toLowerCase() !== "authorization")
				headers[name.toLowerCase()] = value;
		}
		if (options.token && isGithubApi(url))
			headers.authorization = `Bearer ${options.token}`;
		return headers;
	}

	/** Follow redirects by hand: the chain is part of the answer, and the token must not follow it off GitHub. */
	async function fetchFollowing(
		startUrl: string,
		extra: HeaderMap | undefined,
		timeoutMs: number,
		started: number,
	): Promise<Fetched> {
		const signal = AbortSignal.timeout(timeoutMs);
		const redirects: Redirect[] = [];
		let url = startUrl;
		let firstByteMs: number | undefined;
		for (;;) {
			if (options.refuseHost?.(new URL(url).hostname)) {
				return {
					why: {
						reason: "network",
						detail: `${new URL(url).hostname} is a local or private address, which is not asked`,
					},
				};
			}
			const response = await send(url, {
				redirect: "manual",
				signal,
				headers: requestHeaders(url, extra),
			});
			firstByteMs ??= performance.now() - started;
			const next = redirectTarget(response, url);
			if (next === undefined)
				return { hop: { response, url, redirects, firstByteMs } };
			await response.body?.cancel();
			redirects.push({ url, status: response.status });
			if (redirects.length > maxRedirects) {
				return {
					why: {
						reason: "network",
						detail: `more than ${maxRedirects} redirects`,
					},
				};
			}
			if (next === "unsupported") {
				return {
					why: {
						reason: "network",
						detail: "redirect to an address that is not http or https",
					},
				};
			}
			url = next;
		}
	}

	return {
		kind: "node",

		async get(url: string, getOptions: GetOptions = {}): Promise<GetResult> {
			const started = performance.now();
			try {
				const fetched = await fetchFollowing(
					url,
					getOptions.headers,
					getOptions.timeoutMs ?? defaultTimeoutMs,
					started,
				);
				if ("why" in fetched) return { readable: false, why: fetched.why };
				const { response, url: finalUrl, redirects, firstByteMs } = fetched.hop;
				const { bytes, truncated } = await readBody(
					response,
					getOptions.maxBytes ?? defaultMaxBytes,
				);
				return {
					readable: true,
					url: finalUrl,
					status: response.status,
					headers: headerMap(response.headers),
					body: new TextDecoder().decode(bytes),
					truncated,
					redirects,
					timing: { firstByteMs, totalMs: performance.now() - started },
				};
			} catch (error) {
				return { readable: false, why: whyFromError(error) };
			}
		},

		async probe(
			url: string,
			probeOptions: ProbeOptions = {},
		): Promise<ProbeResult> {
			const started = performance.now();
			try {
				const fetched = await fetchFollowing(
					url,
					undefined,
					probeOptions.timeoutMs ?? defaultTimeoutMs,
					started,
				);
				if ("why" in fetched)
					return { readable: false, why: fetched.why, answered: false };
				const { response, url: finalUrl, redirects, firstByteMs } = fetched.hop;
				await response.body?.cancel();
				return {
					readable: true,
					url: finalUrl,
					status: response.status,
					headers: headerMap(response.headers),
					redirects,
					timing: { firstByteMs, totalMs: performance.now() - started },
				};
			} catch (error) {
				return { readable: false, why: whyFromError(error), answered: false };
			}
		},

		async loadImage(url: string): Promise<ImageResult> {
			const started = performance.now();
			try {
				const fetched = await fetchFollowing(
					url,
					undefined,
					defaultTimeoutMs,
					started,
				);
				if ("why" in fetched) return { kind: "failed", why: fetched.why };
				const { response, url: finalUrl } = fetched.hop;
				const headers = headerMap(response.headers);
				if (response.status < 200 || response.status > 299) {
					await response.body?.cancel();
					return {
						kind: "failed",
						why:
							whyFromStatus(response.status, headers) ??
							statusWhy(response.status),
					};
				}
				const { bytes, truncated } = await readBody(response, maxImageBytes);
				if (truncated) return { kind: "failed", why: { reason: "too-large" } };
				const image: ImageResult = {
					kind: "bytes",
					url: finalUrl,
					status: response.status,
					bytes,
				};
				if (headers["content-type"] !== undefined)
					image.contentType = headers["content-type"];
				return image;
			} catch (error) {
				return { kind: "failed", why: whyFromError(error) };
			}
		},
	};
}

function isGithubApi(url: string): boolean {
	const parsed = new URL(url);
	return (
		parsed.protocol === "https:" &&
		parsed.hostname === "api.github.com" &&
		parsed.port === ""
	);
}

const redirectStatuses = [301, 302, 303, 307, 308];

/** Where a redirect points, `"unsupported"` for a scheme other than http and https, nothing if it is no redirect. */
function redirectTarget(
	response: Response,
	from: string,
): string | "unsupported" | undefined {
	const location = response.headers.get("location");
	if (!redirectStatuses.includes(response.status) || location === null)
		return undefined;
	const target = new URL(location, from);
	return target.protocol === "http:" || target.protocol === "https:"
		? target.href
		: "unsupported";
}

function statusWhy(status: number): Why {
	return { reason: "network", detail: `the server answered ${status}` };
}

function headerMap(headers: Headers): HeaderMap {
	const map: HeaderMap = {};
	headers.forEach((value, name) => {
		map[name.toLowerCase()] = value;
	});
	return map;
}

/** Read at most `maxBytes` of a body, then stop and say so. */
async function readBody(
	response: Response,
	maxBytes: number,
): Promise<{ bytes: Uint8Array; truncated: boolean }> {
	const reader = response.body?.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	let truncated = false;
	while (reader) {
		const { done, value } = await reader.read();
		if (done) break;
		const room = maxBytes - total;
		chunks.push(value.length > room ? value.subarray(0, room) : value);
		total += Math.min(value.length, room);
		if (value.length > room) {
			truncated = true;
			await reader.cancel();
			break;
		}
	}
	return { bytes: concat(chunks, total), truncated };
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.length;
	}
	return bytes;
}
