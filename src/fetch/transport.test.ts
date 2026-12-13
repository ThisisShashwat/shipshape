import { describe, expect, it } from "vitest";
import {
	bodyOf,
	encodingOf,
	resetTimeOf,
	whyFromError,
	whyFromStatus,
} from "./transport.ts";

const now = Date.UTC(2026, 11, 12, 12, 0, 0);

/** The text as UTF-16 bytes with the byte order mark a Windows tool writes. */
function utf16(text: string, order: "le" | "be"): Uint8Array {
	const bytes = new Uint8Array(2 + text.length * 2);
	bytes.set(order === "le" ? [0xff, 0xfe] : [0xfe, 0xff]);
	for (let at = 0; at < text.length; at += 1) {
		const unit = text.charCodeAt(at);
		const low = unit & 0xff;
		const high = unit >> 8;
		bytes.set(order === "le" ? [low, high] : [high, low], 2 + at * 2);
	}
	return bytes;
}

describe("the text of a file", () => {
	const text = "flask==3.1.2\r\nrequests>=2\r\n# café\r\n";

	it("is read as UTF-8, with or without a byte order mark", () => {
		const plain = new TextEncoder().encode(text);
		expect(bodyOf(plain, {}).body).toBe(text);
		const marked = new Uint8Array([0xef, 0xbb, 0xbf, ...plain]);
		expect(bodyOf(marked, {}).body).toBe(text);
	});

	it("is read as UTF-16 when it starts with that byte order mark, either way round", () => {
		expect(bodyOf(utf16(text, "le"), {}).body).toBe(text);
		expect(bodyOf(utf16(text, "be"), {}).body).toBe(text);
	});

	it("names the encoding from the first two bytes only", () => {
		expect(encodingOf(new Uint8Array([0xff, 0xfe, 0x61, 0x00]))).toBe(
			"utf-16le",
		);
		expect(encodingOf(new Uint8Array([0xfe, 0xff, 0x00, 0x61]))).toBe(
			"utf-16be",
		);
		expect(encodingOf(new Uint8Array([0x61, 0x00]))).toBe("utf-8");
		expect(encodingOf(new Uint8Array())).toBe("utf-8");
	});

	it("is left as bytes, with no text, for a binary read", () => {
		const bytes = utf16(text, "le");
		expect(bodyOf(bytes, { binary: true })).toEqual({ body: "", bytes });
	});
});

describe("resetTimeOf", () => {
	it("reads x-ratelimit-reset as epoch seconds", () => {
		const reset = String(Date.UTC(2026, 11, 12, 13, 0, 0) / 1000);
		expect(resetTimeOf({ "x-ratelimit-reset": reset }, now)).toBe(
			"2026-12-12T13:00:00.000Z",
		);
	});

	it("reads retry-after as seconds from now, and prefers it", () => {
		expect(
			resetTimeOf({ "retry-after": "90", "x-ratelimit-reset": "1" }, now),
		).toBe("2026-12-12T12:01:30.000Z");
	});

	it("gives nothing for missing or unreadable values", () => {
		expect(resetTimeOf({}, now)).toBeUndefined();
		expect(resetTimeOf({ "x-ratelimit-reset": "soon" }, now)).toBeUndefined();
	});
});

describe("whyFromStatus", () => {
	it.each([
		[404, {}, { reason: "not-found" }],
		[410, {}, { reason: "not-found" }],
		[401, {}, { reason: "forbidden" }],
		[403, {}, { reason: "forbidden" }],
		[451, {}, { reason: "forbidden" }],
		[429, {}, { reason: "rate-limited" }],
		[403, { "x-ratelimit-remaining": "0" }, { reason: "rate-limited" }],
		[
			403,
			{ "retry-after": "60" },
			{ reason: "rate-limited", resetAt: "2026-12-12T12:01:00.000Z" },
		],
		[
			429,
			{ "x-ratelimit-reset": String(Date.UTC(2026, 11, 12, 12, 30, 0) / 1000) },
			{ reason: "rate-limited", resetAt: "2026-12-12T12:30:00.000Z" },
		],
		[403, { "x-ratelimit-remaining": "12" }, { reason: "forbidden" }],
	])("%i with %j means %j", (status, headers, why) => {
		expect(whyFromStatus(status, headers, now)).toEqual(why);
	});

	it.each([200, 204, 301, 304, 409, 422, 500, 503])(
		"%i is an answer, not a reason",
		(status) => {
			expect(whyFromStatus(status, {}, now)).toBeUndefined();
		},
	);
});

describe("whyFromError", () => {
	it("calls a timeout a timeout", () => {
		const timeout = new DOMException(
			"The operation timed out.",
			"TimeoutError",
		);
		expect(whyFromError(timeout)).toEqual({ reason: "timeout" });
		expect(whyFromError(new DOMException("aborted", "AbortError"))).toEqual({
			reason: "timeout",
		});
	});

	it("takes the code of the cause of a failed fetch", () => {
		const error = new TypeError("fetch failed", {
			cause: { code: "ENOTFOUND", message: "getaddrinfo" },
		});
		expect(whyFromError(error)).toEqual({
			reason: "network",
			detail: "ENOTFOUND",
		});
	});

	it("falls back to the message of the cause, then of the error", () => {
		const withMessage = new TypeError("fetch failed", {
			cause: { message: "socket hang up" },
		});
		expect(whyFromError(withMessage)).toEqual({
			reason: "network",
			detail: "socket hang up",
		});
		expect(whyFromError(new Error("boom"))).toEqual({
			reason: "network",
			detail: "boom",
		});
		expect(whyFromError("odd")).toEqual({ reason: "network", detail: "odd" });
	});
});
