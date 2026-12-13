import type { Why } from "../model/fact.ts";
import type { HeaderMap, Redirect, Timing } from "../model/playable.ts";

export type { HeaderMap, Redirect, Timing };

export type GetOptions = {
	/** Request headers. The transport adds `User-Agent` and, for api.github.com only, the token. */
	headers?: HeaderMap;
	timeoutMs?: number;
	/** The body is cut at this many bytes and `truncated` says so. */
	maxBytes?: number;
	/** Give the bytes as they came, in `bytes`, and no `body`: for a file that is not text (a spreadsheet, a zip). */
	binary?: boolean;
};

export type ProbeOptions = { timeoutMs?: number };

export type ImageOptions = { timeoutMs?: number };

/**
 * What a read gives. A response the environment could not read is a value, not an exception:
 * the clients turn it into a `Fact` with the reason, so no rule ever sees a silent gap.
 */
export type GetResult =
	| {
			readable: true;
			/** The address that finally answered, after redirects. */
			url: string;
			status: number;
			headers: HeaderMap;
			/** The body as text; empty when the read was `binary`. */
			body: string;
			/** The body as it came, when the read was `binary`. */
			bytes?: Uint8Array;
			truncated: boolean;
			redirects: Redirect[];
			timing: Timing;
	  }
	| { readable: false; why: Why };

export type ProbeResult =
	| {
			readable: true;
			url: string;
			status: number;
			headers: HeaderMap;
			redirects: Redirect[];
			timing: Timing;
	  }
	| {
			readable: false;
			why: Why;
			/** A browser's opaque fetch resolved: the site answered, though nothing about the answer is readable. */
			answered: boolean;
			timing?: Timing;
	  };

export type ImageResult =
	/** The bytes (Node, or a browser when the host allows it). */
	| {
			kind: "bytes";
			url: string;
			status: number;
			contentType?: string;
			bytes: Uint8Array;
	  }
	/** A browser showed the image but would not give out its bytes: only the size is known. */
	| { kind: "loaded"; width: number; height: number }
	| { kind: "failed"; why: Why };

/** How bytes are fetched. The only layer that does input or output is the one that implements this. */
export interface Transport {
	readonly kind: "browser" | "node";
	get(url: string, options?: GetOptions): Promise<GetResult>;
	probe(url: string, options?: ProbeOptions): Promise<ProbeResult>;
	loadImage(url: string, options?: ImageOptions): Promise<ImageResult>;
}

/**
 * What a browser asks a page with. Some hosts answer a request that asks for anything else, such as
 * Node's default of accepting any type, with a 404 for a page that exists (crates.io does), so a
 * probe or a page read of a Playable URL asks like a browser does.
 */
export const pageAccept = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5";

/**
 * The encoding of a text file: UTF-8, unless it starts with a UTF-16 byte order mark. Windows tools
 * write UTF-16 (PowerShell's `pip freeze > requirements.txt`, a spreadsheet saved as Unicode text),
 * and read as UTF-8 each letter is followed by a NUL, so no reader finds a word in it. 0xFF never
 * occurs in UTF-8, so a file that starts with one of these marks is not UTF-8 text.
 */
export function encodingOf(
	bytes: Uint8Array,
): "utf-8" | "utf-16le" | "utf-16be" {
	if (bytes[0] === 0xff && bytes[1] === 0xfe) return "utf-16le";
	if (bytes[0] === 0xfe && bytes[1] === 0xff) return "utf-16be";
	return "utf-8";
}

/** The body of a read as `GetResult` gives it: its text, or, for a `binary` read, its bytes and no text. */
export function bodyOf(
	bytes: Uint8Array,
	options: GetOptions,
): { body: string; bytes?: Uint8Array } {
	return options.binary
		? { body: "", bytes }
		: { body: new TextDecoder(encodingOf(bytes)).decode(bytes) };
}

export const defaultTimeoutMs = 30_000;
export const defaultMaxBytes = 8 * 1024 * 1024;
export const maxImageBytes = 10 * 1024 * 1024;
export const maxRedirects = 5;

/** The rate-limit reset of a response as an ISO time, from `retry-after` or `x-ratelimit-reset`. */
export function resetTimeOf(
	headers: HeaderMap,
	now: number = Date.now(),
): string | undefined {
	const retryAfter = Number(headers["retry-after"]);
	if (headers["retry-after"] !== undefined && Number.isFinite(retryAfter)) {
		return new Date(now + retryAfter * 1000).toISOString();
	}
	const reset = Number(headers["x-ratelimit-reset"]);
	if (headers["x-ratelimit-reset"] !== undefined && Number.isFinite(reset)) {
		return new Date(reset * 1000).toISOString();
	}
	return undefined;
}

function isRateLimited(status: number, headers: HeaderMap): boolean {
	if (status === 429) return true;
	return (
		status === 403 &&
		(headers["x-ratelimit-remaining"] === "0" ||
			headers["retry-after"] !== undefined)
	);
}

/**
 * The reason a response cannot be used as a fact, for the statuses that mean that: a missing page,
 * a refusal, a rate limit. Statuses that are answers in their own right (2xx, 3xx, 5xx) give nothing.
 */
export function whyFromStatus(
	status: number,
	headers: HeaderMap,
	now: number = Date.now(),
): Why | undefined {
	if (isRateLimited(status, headers)) {
		const resetAt = resetTimeOf(headers, now);
		return resetAt === undefined
			? { reason: "rate-limited" }
			: { reason: "rate-limited", resetAt };
	}
	if (status === 404 || status === 410) return { reason: "not-found" };
	if (status === 401 || status === 403 || status === 451)
		return { reason: "forbidden" };
	return undefined;
}

/** The reason a request failed before any answer arrived: a timeout, DNS, a refused connection, TLS. */
export function whyFromError(error: unknown): Why {
	if (error instanceof Error) {
		if (error.name === "TimeoutError" || error.name === "AbortError")
			return { reason: "timeout" };
		return { reason: "network", detail: errorDetail(error) };
	}
	return { reason: "network", detail: String(error) };
}

/** undici reports `fetch failed` and puts the useful part (`ENOTFOUND`, `ECONNREFUSED`) in `cause`. */
function errorDetail(error: Error): string {
	const cause = (error as { cause?: { code?: unknown; message?: unknown } })
		.cause;
	if (typeof cause?.code === "string") return cause.code;
	if (typeof cause?.message === "string") return cause.message;
	return error.message;
}
