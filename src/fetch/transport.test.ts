import { describe, expect, it } from "vitest";
import { resetTimeOf, whyFromError, whyFromStatus } from "./transport.ts";

const now = Date.UTC(2026, 11, 12, 12, 0, 0);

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
