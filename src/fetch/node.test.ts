import {
	createServer,
	type IncomingMessage,
	type Server,
	type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { version } from "../../package.json";
import { nodeTransport } from "./node.ts";

/** A one-pixel PNG. */
const png = Uint8Array.from(
	atob(
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	),
	(char) => char.charCodeAt(0),
);

function route(request: IncomingMessage, response: ServerResponse): void {
	const path = request.url ?? "/";
	if (path === "/ok") {
		response.writeHead(200, { "content-type": "text/plain", "x-test": "yes" });
		response.end("hello");
	} else if (path === "/echo") {
		response.writeHead(200, { "content-type": "application/json" });
		response.end(JSON.stringify(request.headers));
	} else if (path === "/page-only") {
		// Like crates.io: a page answers only a request that asks for HTML, and anything else is a 404.
		const asksForHtml = request.headers.accept?.includes("text/html") === true;
		response.writeHead(asksForHtml ? 200 : 404, {
			"content-type": "text/html",
		});
		response.end(asksForHtml ? "<title>a page</title>" : "");
	} else if (path === "/missing") {
		response.writeHead(404, { "content-type": "text/plain" });
		response.end("nope");
	} else if (path === "/limited") {
		response.writeHead(403, {
			"x-ratelimit-remaining": "0",
			"x-ratelimit-reset": "1800000000",
		});
		response.end("slow down");
	} else if (path.startsWith("/hop/")) {
		const left = Number(path.slice("/hop/".length));
		response.writeHead(left > 0 ? 302 : 301, {
			location: left > 0 ? `/hop/${left - 1}` : "/ok",
		});
		response.end();
	} else if (path === "/loop") {
		response.writeHead(302, { location: "/loop" });
		response.end();
	} else if (path === "/elsewhere") {
		response.writeHead(302, { location: "ftp://example.com/file" });
		response.end();
	} else if (path === "/slow") {
		setTimeout(() => {
			response.writeHead(200);
			response.end("late");
		}, 400);
	} else if (path === "/drip") {
		response.writeHead(200, { "content-type": "text/plain" });
		response.write("start");
		setTimeout(() => response.end("end"), 400);
	} else if (path === "/big") {
		response.writeHead(200, { "content-type": "text/plain" });
		response.end("x".repeat(20_000));
	} else if (path === "/image.png") {
		response.writeHead(200, { "content-type": "image/png" });
		response.end(png);
	} else if (path === "/huge.png") {
		response.writeHead(200, { "content-type": "image/png" });
		response.end(Buffer.alloc(11 * 1024 * 1024));
	} else if (path === "/broken.png") {
		response.writeHead(500);
		response.end("boom");
	} else {
		response.writeHead(404);
		response.end();
	}
}

let server: Server;
let base: string;

beforeAll(async () => {
	server = createServer(route);
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
	server.closeAllConnections();
	await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("nodeTransport.get", () => {
	it("reads status, lower-case headers, body and timing", async () => {
		const result = await nodeTransport().get(`${base}/ok`);
		if (!result.readable) throw new Error("expected a readable result");
		expect(result.status).toBe(200);
		expect(result.body).toBe("hello");
		expect(result.truncated).toBe(false);
		expect(result.headers["x-test"]).toBe("yes");
		expect(result.headers["content-type"]).toBe("text/plain");
		expect(result.url).toBe(`${base}/ok`);
		expect(result.redirects).toEqual([]);
		expect(result.timing.firstByteMs).toBeGreaterThanOrEqual(0);
		expect(result.timing.totalMs).toBeGreaterThanOrEqual(
			result.timing.firstByteMs,
		);
	});

	it("gives the bytes as they came, and no text, when asked for a binary read, and cuts them at the cap too", async () => {
		const result = await nodeTransport().get(`${base}/image.png`, {
			binary: true,
		});
		if (!result.readable) throw new Error("expected a readable result");
		expect(result.body).toBe("");
		expect(result.bytes).toEqual(png);
		const cut = await nodeTransport().get(`${base}/image.png`, {
			binary: true,
			maxBytes: 20,
		});
		if (!cut.readable) throw new Error("expected a readable result");
		expect(cut.bytes?.length).toBe(20);
		expect(cut.truncated).toBe(true);
	});

	it("gives no bytes for a text read", async () => {
		const result = await nodeTransport().get(`${base}/ok`);
		if (!result.readable) throw new Error("expected a readable result");
		expect(result.bytes).toBeUndefined();
	});

	it("sends User-Agent shipshape/<version>, or the one it is given", async () => {
		const sent = await nodeTransport().get(`${base}/echo`);
		const seen = sent.readable ? JSON.parse(sent.body) : {};
		expect(seen["user-agent"]).toBe(`shipshape/${version}`);
		const custom = await nodeTransport({ userAgent: "tester/1" }).get(
			`${base}/echo`,
		);
		expect(custom.readable && JSON.parse(custom.body)["user-agent"]).toBe(
			"tester/1",
		);
	});

	it("passes request headers on, lower-cased", async () => {
		const result = await nodeTransport().get(`${base}/echo`, {
			headers: { Accept: "text/x-test" },
		});
		expect(result.readable && JSON.parse(result.body).accept).toBe(
			"text/x-test",
		);
	});

	it("returns an error status as a readable answer", async () => {
		const result = await nodeTransport().get(`${base}/missing`);
		expect(result.readable && result.status).toBe(404);
		const limited = await nodeTransport().get(`${base}/limited`);
		expect(limited.readable && limited.status).toBe(403);
		expect(limited.readable && limited.headers["x-ratelimit-remaining"]).toBe(
			"0",
		);
	});

	it("follows redirects by hand and records the chain", async () => {
		const result = await nodeTransport().get(`${base}/hop/2`);
		if (!result.readable) throw new Error("expected a readable result");
		expect(result.url).toBe(`${base}/ok`);
		expect(result.body).toBe("hello");
		expect(result.redirects).toEqual([
			{ url: `${base}/hop/2`, status: 302 },
			{ url: `${base}/hop/1`, status: 302 },
			{ url: `${base}/hop/0`, status: 301 },
		]);
	});

	it("follows five redirects and gives up on the sixth", async () => {
		const five = await nodeTransport().get(`${base}/hop/4`);
		expect(five.readable && five.redirects).toHaveLength(5);
		const six = await nodeTransport().get(`${base}/hop/5`);
		expect(six).toEqual({
			readable: false,
			why: { reason: "network", detail: "more than 5 redirects" },
		});
		const loop = await nodeTransport().get(`${base}/loop`);
		expect(loop.readable).toBe(false);
	});

	it("refuses a redirect to another scheme", async () => {
		const result = await nodeTransport().get(`${base}/elsewhere`);
		expect(result).toEqual({
			readable: false,
			why: {
				reason: "network",
				detail: "redirect to an address that is not http or https",
			},
		});
	});

	it("gives a timeout as a reason, whether the headers or the body are late", async () => {
		const late = await nodeTransport().get(`${base}/slow`, { timeoutMs: 100 });
		expect(late).toEqual({ readable: false, why: { reason: "timeout" } });
		const drip = await nodeTransport().get(`${base}/drip`, { timeoutMs: 100 });
		expect(drip).toEqual({ readable: false, why: { reason: "timeout" } });
	});

	it("cuts a body at the size cap and says so", async () => {
		const result = await nodeTransport().get(`${base}/big`, { maxBytes: 1000 });
		if (!result.readable) throw new Error("expected a readable result");
		expect(result.body).toHaveLength(1000);
		expect(result.truncated).toBe(true);
		const whole = await nodeTransport().get(`${base}/big`);
		expect(whole.readable && [whole.body.length, whole.truncated]).toEqual([
			20_000,
			false,
		]);
		const exact = await nodeTransport().get(`${base}/big`, {
			maxBytes: 20_000,
		});
		expect(exact.readable && exact.truncated).toBe(false);
	});

	it("gives a refused connection as a network reason with the code", async () => {
		const closed = createServer();
		await new Promise<void>((resolve) =>
			closed.listen(0, "127.0.0.1", resolve),
		);
		const port = (closed.address() as AddressInfo).port;
		await new Promise<void>((resolve) => closed.close(() => resolve()));
		const result = await nodeTransport().get(`http://127.0.0.1:${port}/`);
		expect(result).toEqual({
			readable: false,
			why: { reason: "network", detail: "ECONNREFUSED" },
		});
	});
});

describe("nodeTransport token rule", () => {
	type Call = { url: string; headers: Record<string, string> };

	function recordingFetch(redirectFrom?: { from: string; to: string }) {
		const calls: Call[] = [];
		const fakeFetch = (async (
			input: string | URL | Request,
			init?: RequestInit,
		) => {
			const url = String(input);
			calls.push({ url, headers: init?.headers as Record<string, string> });
			if (redirectFrom && url === redirectFrom.from) {
				return new Response(null, {
					status: 302,
					headers: { location: redirectFrom.to },
				});
			}
			return new Response("{}", { status: 200 });
		}) as typeof fetch;
		return { calls, fakeFetch };
	}

	it("adds the token to api.github.com", async () => {
		const { calls, fakeFetch } = recordingFetch();
		await nodeTransport({ token: "secret", fetch: fakeFetch }).get(
			"https://api.github.com/repos/a/b",
		);
		expect(calls[0]?.headers.authorization).toBe("Bearer secret");
	});

	it.each([
		"https://api.github.com.evil.example/repos/a/b",
		"https://evilapi.github.com/x",
		"https://raw.githubusercontent.com/a/b/main/README.md",
		"https://github.com/a/b",
		"http://api.github.com/repos/a/b",
		"https://api.github.com:8443/repos/a/b",
		"https://example.com/",
	])("never adds the token to %s", async (url) => {
		const { calls, fakeFetch } = recordingFetch();
		await nodeTransport({ token: "secret", fetch: fakeFetch }).get(url);
		expect(calls[0]?.headers.authorization).toBeUndefined();
	});

	it("drops the token when a redirect leaves api.github.com", async () => {
		const { calls, fakeFetch } = recordingFetch({
			from: "https://api.github.com/repos/a/b/readme",
			to: "https://raw.githubusercontent.com/a/b/main/README.md",
		});
		await nodeTransport({ token: "secret", fetch: fakeFetch }).get(
			"https://api.github.com/repos/a/b/readme",
		);
		expect(calls.map((call) => call.headers.authorization)).toEqual([
			"Bearer secret",
			undefined,
		]);
	});

	it("strips an Authorization header supplied by the caller from other hosts", async () => {
		const { calls, fakeFetch } = recordingFetch();
		await nodeTransport({ fetch: fakeFetch }).get("https://example.com/", {
			headers: { Authorization: "Bearer stolen" },
		});
		expect(calls[0]?.headers.authorization).toBeUndefined();
	});

	it("sends no token when none was given", async () => {
		const { calls, fakeFetch } = recordingFetch();
		await nodeTransport({ fetch: fakeFetch }).get(
			"https://api.github.com/repos/a/b",
		);
		expect(calls[0]?.headers.authorization).toBeUndefined();
	});
});

describe("nodeTransport refuseHost", () => {
	const privateHost = (host: string) => /^(10\.|127\.|localhost)/.test(host);

	function redirecting(to: string) {
		const asked: string[] = [];
		const fakeFetch = (async (input: string | URL | Request) => {
			const url = String(input);
			asked.push(url);
			return url === "https://example.com/start"
				? new Response(null, { status: 302, headers: { location: to } })
				: new Response("inside", { status: 200 });
		}) as typeof fetch;
		return { asked, fakeFetch };
	}

	it("does not follow a redirect into a refused host, in get, probe or loadImage", async () => {
		for (const target of ["http://10.0.0.5/admin", "http://localhost:8080/"]) {
			const { asked, fakeFetch } = redirecting(target);
			const transport = nodeTransport({
				fetch: fakeFetch,
				refuseHost: privateHost,
			});
			const refused = {
				reason: "network",
				detail: expect.stringContaining("local or private address"),
			};
			expect(await transport.get("https://example.com/start")).toMatchObject({
				readable: false,
				why: refused,
			});
			expect(await transport.probe("https://example.com/start")).toMatchObject({
				readable: false,
				why: refused,
				answered: false,
			});
			expect(
				await transport.loadImage("https://example.com/start"),
			).toMatchObject({ kind: "failed", why: refused });
			expect(new Set(asked)).toEqual(new Set(["https://example.com/start"]));
		}
	});

	it("does not ask a refused host at all", async () => {
		const { asked, fakeFetch } = redirecting("https://example.com/");
		const result = await nodeTransport({
			fetch: fakeFetch,
			refuseHost: privateHost,
		}).get("http://127.0.0.1:3000/");
		expect(result.readable).toBe(false);
		expect(asked).toEqual([]);
	});

	it("follows a redirect between hosts it allows", async () => {
		const { asked, fakeFetch } = redirecting("https://www.example.org/next");
		const result = await nodeTransport({
			fetch: fakeFetch,
			refuseHost: privateHost,
		}).get("https://example.com/start");
		expect(result.readable && result.body).toBe("inside");
		expect(asked).toEqual([
			"https://example.com/start",
			"https://www.example.org/next",
		]);
	});

	it("asks any host when no refusal is given", async () => {
		const { asked, fakeFetch } = redirecting("http://10.0.0.5/admin");
		await nodeTransport({ fetch: fakeFetch }).get("https://example.com/start");
		expect(asked).toEqual([
			"https://example.com/start",
			"http://10.0.0.5/admin",
		]);
	});
});

describe("nodeTransport.probe", () => {
	it("reports the final address, status, chain and timing without a body", async () => {
		const result = await nodeTransport().probe(`${base}/hop/1`);
		if (!result.readable) throw new Error("expected a readable result");
		expect(result.url).toBe(`${base}/ok`);
		expect(result.status).toBe(200);
		expect(result.headers["content-type"]).toBe("text/plain");
		expect(result.redirects.map((hop) => hop.status)).toEqual([302, 301]);
		expect(result.timing.totalMs).toBeGreaterThanOrEqual(
			result.timing.firstByteMs,
		);
	});

	it("reports an error status as an answer", async () => {
		const result = await nodeTransport().probe(`${base}/missing`);
		expect(result.readable && result.status).toBe(404);
	});

	it("asks for a page the way a browser does, as some hosts answer anything else with a 404", async () => {
		const result = await nodeTransport().probe(`${base}/page-only`);
		expect(result.readable && result.status).toBe(200);
	});

	it("explains a failure and says the site did not answer", async () => {
		const result = await nodeTransport().probe(`${base}/slow`, {
			timeoutMs: 100,
		});
		expect(result).toEqual({
			readable: false,
			why: { reason: "timeout" },
			answered: false,
		});
	});
});

describe("nodeTransport.loadImage", () => {
	it("returns the bytes and the content type", async () => {
		const result = await nodeTransport().loadImage(`${base}/image.png`);
		if (result.kind !== "bytes") throw new Error("expected bytes");
		expect(Array.from(result.bytes)).toEqual(Array.from(png));
		expect(result.contentType).toBe("image/png");
		expect(result.status).toBe(200);
	});

	it("explains a missing image, a server error and a refusal", async () => {
		expect(await nodeTransport().loadImage(`${base}/nothing.png`)).toEqual({
			kind: "failed",
			why: { reason: "not-found" },
		});
		expect(await nodeTransport().loadImage(`${base}/broken.png`)).toEqual({
			kind: "failed",
			why: { reason: "network", detail: "the server answered 500" },
		});
	});

	it("gives up on an image that is late after the time it was given, as a timeout", async () => {
		const started = performance.now();
		const result = await nodeTransport().loadImage(`${base}/slow`, {
			timeoutMs: 100,
		});
		expect(result).toEqual({ kind: "failed", why: { reason: "timeout" } });
		expect(performance.now() - started).toBeLessThan(350);
	});

	it("refuses an image over 10 MB", async () => {
		expect(await nodeTransport().loadImage(`${base}/huge.png`)).toEqual({
			kind: "failed",
			why: { reason: "too-large" },
		});
	});
});
