import { describe, expect, it } from "vitest";
import { type BrowserTransportOptions, browserTransport } from "./browser.ts";

// Everything here is synthetic: a browser's cross-origin rules cannot be reproduced in Node, so the
// stub `fetch` rejects with a TypeError (what a browser does when CORS, mixed content or the network
// stops a request) or answers, and the tests check what the transport makes of each.

type Call = { url: string; init: RequestInit };

function stubFetch(answer: (call: Call) => Response | Promise<Response>): {
	fetch: typeof fetch;
	calls: Call[];
} {
	const calls: Call[] = [];
	const stub = (async (input: string | URL | Request, init?: RequestInit) => {
		const call = { url: String(input), init: init ?? {} };
		calls.push(call);
		return answer(call);
	}) as typeof fetch;
	return { fetch: stub, calls };
}

const blocked = () => {
	throw new TypeError("Failed to fetch");
};

/** What a browser gives for `mode: "no-cors"`: a response that proves the site answered and shows nothing. */
const opaque = () => {
	const response = new Response(null);
	Object.defineProperty(response, "type", { value: "opaque" });
	return response;
};

/** A clock that moves 5 ms each time it is read, so the timings are exact. */
function steppingClock() {
	let time = 0;
	return () => {
		time += 5;
		return time;
	};
}

function transportWith(
	stub: { fetch: typeof fetch },
	more: BrowserTransportOptions = {},
) {
	return browserTransport({
		fetch: stub.fetch,
		pageProtocol: "https:",
		offline: () => false,
		now: steppingClock(),
		...more,
	});
}

describe("browserTransport: get", () => {
	it("reads a response in CORS mode: status, lower-case headers, body and timing", async () => {
		const stub = stubFetch(
			() =>
				new Response("hello", {
					status: 200,
					headers: { "Content-Type": "text/plain", "X-Thing": "1" },
				}),
		);
		const result = await transportWith(stub).get("https://example.com/a");
		expect(result).toMatchObject({
			readable: true,
			url: "https://example.com/a",
			status: 200,
			body: "hello",
			truncated: false,
			redirects: [],
			headers: { "content-type": "text/plain", "x-thing": "1" },
		});
		expect(result.readable && result.timing.firstByteMs).toBe(5);
		expect(result.readable && result.timing.totalMs).toBeGreaterThan(5);
		expect(stub.calls[0]?.init.mode).toBe("cors");
	});

	it("gives the bytes as they came, and no text, for a binary read", async () => {
		const zipStart = Uint8Array.from([
			0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe, 0x00,
		]);
		const stub = stubFetch(() => new Response(zipStart));
		const result = await transportWith(stub).get("https://example.com/b", {
			binary: true,
		});
		expect(result).toMatchObject({ readable: true, body: "" });
		expect(result.readable && result.bytes).toEqual(zipStart);
		// A text read of the same bytes would have mangled the high ones.
		const text = await transportWith(stub).get("https://example.com/b");
		expect(text.readable && text.bytes).toBeUndefined();
	});

	it("an error status is an answer, not a failure", async () => {
		const stub = stubFetch(() => new Response("nope", { status: 404 }));
		const result = await transportWith(stub).get("https://example.com/x");
		expect(result).toMatchObject({ readable: true, status: 404 });
	});

	it("cuts a body at the size cap and says so", async () => {
		const stub = stubFetch(() => new Response("0123456789"));
		const result = await transportWith(stub).get("https://example.com/big", {
			maxBytes: 4,
		});
		expect(result).toMatchObject({
			readable: true,
			body: "0123",
			truncated: true,
		});
	});

	it("keeps the final address a browser reports after its own redirects", async () => {
		const response = new Response("moved here");
		Object.defineProperty(response, "url", { value: "https://example.com/b" });
		const stub = stubFetch(() => response);
		const result = await transportWith(stub).get("https://example.com/a");
		expect(result).toMatchObject({
			readable: true,
			url: "https://example.com/b",
			redirects: [],
		});
	});

	it("a request the browser stops is a browser limit on another site", async () => {
		const stub = stubFetch(blocked);
		expect(await transportWith(stub).get("https://example.com/a")).toEqual({
			readable: false,
			why: { reason: "browser-cors" },
		});
	});

	it("but on a host that allows every origin it is a failed request, not a limit", async () => {
		const stub = stubFetch(blocked);
		for (const url of [
			"https://api.github.com/repos/o/r",
			"https://raw.githubusercontent.com/o/r/main/a",
			"https://registry.npmjs.org/left-pad/latest",
			"https://pypi.org/pypi/requests/json",
			"https://crates.io/api/v1/crates/serde",
			"https://api.modrinth.com/v2/project/sodium",
			"https://addons.mozilla.org/api/v5/addons/addon/ublock-origin/",
		]) {
			const result = await transportWith(stub).get(url);
			expect(result, url).toMatchObject({
				readable: false,
				why: { reason: "network" },
			});
		}
	});

	it("on a host where something measured was not readable it stays a browser limit", async () => {
		const stub = stubFetch(blocked);
		for (const url of [
			"https://hub.docker.com/v2/namespaces/library/repositories/nginx",
			"https://someone.itch.io/game",
			"https://chromewebstore.google.com/detail/x/abcdefghijklmnopabcdefghijklmnop",
		]) {
			expect(await transportWith(stub).get(url), url).toEqual({
				readable: false,
				why: { reason: "browser-cors" },
			});
		}
	});

	it("an offline browser is a network failure whatever the host", async () => {
		const stub = stubFetch(blocked);
		const result = await transportWith(stub, { offline: () => true }).get(
			"https://example.com/a",
		);
		expect(result).toMatchObject({
			readable: false,
			why: { reason: "network", detail: expect.stringContaining("offline") },
		});
	});

	it("an http link from an https page is not asked", async () => {
		const stub = stubFetch(() => new Response("x"));
		const result = await transportWith(stub).get("http://example.com/a");
		expect(result).toEqual({
			readable: false,
			why: { reason: "browser-mixed-content" },
		});
		expect(stub.calls).toHaveLength(0);
	});

	it("an http link is asked from an http page", async () => {
		const stub = stubFetch(() => new Response("x"));
		const result = await transportWith(stub, { pageProtocol: "http:" }).get(
			"http://localhost:8000/a",
		);
		expect(result.readable).toBe(true);
	});

	it("a slow server is a timeout", async () => {
		const stub = stubFetch(
			({ init }) =>
				new Promise<Response>((_resolve, reject) => {
					init.signal?.addEventListener("abort", () =>
						reject(init.signal?.reason),
					);
				}),
		);
		const result = await transportWith(stub).get("https://example.com/slow", {
			timeoutMs: 10,
		});
		expect(result).toEqual({ readable: false, why: { reason: "timeout" } });
	});
});

describe("browserTransport: the token", () => {
	const token = "ghp_secret_token";
	const authorizationOf = (call: Call | undefined) =>
		new Headers(call?.init.headers).get("authorization");

	it("is sent to api.github.com", async () => {
		const stub = stubFetch(() => new Response("{}"));
		await transportWith(stub, { token }).get(
			"https://api.github.com/repos/o/r",
		);
		expect(authorizationOf(stub.calls[0])).toBe(`Bearer ${token}`);
	});

	it("is asked for again at each request when it is given as a function", async () => {
		let current: string | undefined;
		const stub = stubFetch(() => new Response("{}"));
		const transport = transportWith(stub, { token: () => current });
		await transport.get("https://api.github.com/a");
		current = token;
		await transport.get("https://api.github.com/b");
		current = undefined;
		await transport.get("https://api.github.com/c");
		expect(stub.calls.map(authorizationOf)).toEqual([
			null,
			`Bearer ${token}`,
			null,
		]);
	});

	it.each([
		"https://raw.githubusercontent.com/o/r/main/a",
		"https://api.github.com.example.com/x",
		"https://example.com/api.github.com",
		"https://github.com/o/r",
		"https://api.github.com:8443/x",
	])("is not sent to %s", async (url) => {
		const stub = stubFetch(() => new Response("{}"));
		await transportWith(stub, { token }).get(url);
		expect(authorizationOf(stub.calls[0])).toBeNull();
	});

	it("is not sent when the caller supplies an authorization header of its own to another host", async () => {
		const stub = stubFetch(() => new Response("{}"));
		await transportWith(stub, { token }).get("https://example.com/x", {
			headers: { Authorization: "Bearer other" },
		});
		expect(authorizationOf(stub.calls[0])).toBeNull();
	});

	it("passes the other headers on, in lower case", async () => {
		const stub = stubFetch(() => new Response("{}"));
		await transportWith(stub).get("https://api.github.com/repos/o/r", {
			headers: { Accept: "application/vnd.github+json" },
		});
		expect(new Headers(stub.calls[0]?.init.headers).get("accept")).toBe(
			"application/vnd.github+json",
		);
	});
});

describe("browserTransport: probe", () => {
	it("reads the answer of a site that allows it: status, headers and the time to the response", async () => {
		const stub = stubFetch(
			() =>
				new Response("body", {
					status: 200,
					headers: { server: "nginx" },
				}),
		);
		const result = await transportWith(stub).probe("https://example.com/app");
		expect(result).toMatchObject({
			readable: true,
			url: "https://example.com/app",
			status: 200,
			headers: { server: "nginx" },
			redirects: [],
			timing: { firstByteMs: 5 },
		});
	});

	it("an error status is an answer", async () => {
		const stub = stubFetch(() => new Response("", { status: 503 }));
		const result = await transportWith(stub).probe("https://example.com/app");
		expect(result).toMatchObject({ readable: true, status: 503 });
	});

	it("a site that refuses browsers but answers a no-cors request is unreadable but answered", async () => {
		const stub = stubFetch(({ init }) => {
			if (init.mode === "no-cors") return opaque();
			throw new TypeError("Failed to fetch");
		});
		const result = await transportWith(stub).probe("https://example.com/app");
		expect(result).toEqual({
			readable: false,
			why: { reason: "browser-cors" },
			answered: true,
			timing: { firstByteMs: 5, totalMs: 5 },
		});
		expect(stub.calls.map((call) => call.init.mode)).toEqual([
			"cors",
			"no-cors",
		]);
	});

	it("sends no token and no custom header on the retry", async () => {
		const stub = stubFetch(({ init }) => {
			if (init.mode === "no-cors") return opaque();
			throw new TypeError("Failed to fetch");
		});
		await transportWith(stub, { token: "ghp_x" }).probe("https://example.com/");
		expect(stub.calls[1]?.init.headers).toBeUndefined();
	});

	it("a site that answers neither way is unreachable from this browser, which is not the same as down", async () => {
		const stub = stubFetch(blocked);
		const result = await transportWith(stub).probe("https://example.com/app");
		expect(result).toEqual({
			readable: false,
			why: { reason: "browser-unreachable" },
			answered: false,
		});
		expect(stub.calls.map((call) => call.init.mode)).toEqual([
			"cors",
			"no-cors",
		]);
	});

	it("an offline browser that gets no answer either way says it is offline", async () => {
		const stub = stubFetch(blocked);
		const result = await transportWith(stub, { offline: () => true }).probe(
			"https://example.com/app",
		);
		expect(result).toMatchObject({
			readable: false,
			why: { reason: "network", detail: expect.stringContaining("offline") },
			answered: false,
		});
	});

	it("an http link from an https page is not asked and not answered", async () => {
		const stub = stubFetch(() => new Response("x"));
		const result = await transportWith(stub).probe("http://example.com/app");
		expect(result).toEqual({
			readable: false,
			why: { reason: "browser-mixed-content" },
			answered: false,
		});
		expect(stub.calls).toHaveLength(0);
	});

	it("a slow site is a timeout and did not answer", async () => {
		const stub = stubFetch(
			({ init }) =>
				new Promise<Response>((_resolve, reject) => {
					init.signal?.addEventListener("abort", () =>
						reject(init.signal?.reason),
					);
				}),
		);
		const result = await transportWith(stub).probe("https://example.com/slow", {
			timeoutMs: 10,
		});
		expect(result).toMatchObject({
			readable: false,
			why: { reason: "timeout" },
			answered: false,
		});
	});
});

describe("browserTransport: loadImage", () => {
	const never = () => {
		throw new Error("the picture loader must not be used");
	};

	it("shows an image in an img element and reports only its size", async () => {
		const requested: string[] = [];
		const transport = transportWith(stubFetch(never), {
			loadPicture: async (url) => {
				requested.push(url);
				return { width: 640, height: 480 };
			},
		});
		expect(await transport.loadImage("https://example.com/shot.png")).toEqual({
			kind: "loaded",
			width: 640,
			height: 480,
		});
		expect(requested).toEqual(["https://example.com/shot.png"]);
	});

	it("gives the picture loader the time it was given, or its own default", async () => {
		const limits: number[] = [];
		const transport = transportWith(stubFetch(never), {
			loadPicture: async (_url, timeoutMs) => {
				limits.push(timeoutMs);
				return { width: 1, height: 1 };
			},
		});
		await transport.loadImage("https://example.com/a.png", { timeoutMs: 1234 });
		await transport.loadImage("https://example.com/b.png");
		expect(limits).toEqual([1234, 30_000]);
	});

	it("a picture that does not load fails with the reason", async () => {
		const transport = transportWith(stubFetch(never), {
			loadPicture: async () => {
				throw new Error("the picture did not load");
			},
		});
		expect(
			await transport.loadImage("https://example.com/x.png"),
		).toMatchObject({ kind: "failed", why: { reason: "network" } });
	});

	it("a picture that takes too long is a timeout", async () => {
		const transport = transportWith(stubFetch(never), {
			loadPicture: async () => {
				throw new DOMException("too slow", "TimeoutError");
			},
		});
		expect(await transport.loadImage("https://example.com/x.png")).toEqual({
			kind: "failed",
			why: { reason: "timeout" },
		});
	});

	it("an http picture on an https page is not asked", async () => {
		const transport = transportWith(stubFetch(never), {
			loadPicture: never,
		});
		expect(await transport.loadImage("http://example.com/x.png")).toEqual({
			kind: "failed",
			why: { reason: "browser-mixed-content" },
		});
	});
});

describe("browserTransport", () => {
	it("says it is a browser", () => {
		expect(transportWith(stubFetch(() => new Response())).kind).toBe("browser");
	});
});
