import {
	createServer,
	type IncomingMessage,
	type Server,
	type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FixtureTransport } from "./fixture.ts";
import { nodeTransport } from "./node.ts";
import { getPage, pageBytes, probeUrl } from "./probe.ts";
import type { Transport } from "./transport.ts";

const html = "text/html; charset=utf-8";
const clock = () => new Date("2026-12-12T12:00:00Z");

function route(request: IncomingMessage, response: ServerResponse): void {
	const path = request.url ?? "/";
	if (path === "/ok") {
		response.writeHead(200, {
			"content-type": html,
			server: "test-server",
			"set-cookie": "session=secret; HttpOnly",
			"x-powered-by": "nobody",
		});
		response.end("<title>Hello</title><p>Hi</p>");
	} else if (path === "/missing") {
		response.writeHead(404, { "content-type": html });
		response.end("<title>Not found</title>");
	} else if (path === "/broken") {
		response.writeHead(503, { "content-type": html, "retry-after": "120" });
		response.end("down");
	} else if (path === "/hop") {
		response.writeHead(302, { location: "/ok" });
		response.end();
	} else if (path === "/loop") {
		response.writeHead(302, { location: "/loop" });
		response.end();
	} else if (path === "/slow") {
		setTimeout(() => {
			response.writeHead(200, { "content-type": html });
			response.end("late");
		}, 500);
	} else if (path === "/challenge") {
		response.writeHead(403, {
			"content-type": html,
			server: "cloudflare",
			"cf-mitigated": "challenge",
		});
		response.end("<title>Just a moment...</title>");
	} else if (path === "/login") {
		response.writeHead(401, {
			"content-type": html,
			"www-authenticate": 'Basic realm="x"',
		});
		response.end('<form><input type="password"></form>');
	} else if (path === "/limited") {
		response.writeHead(429, { "retry-after": "60" });
		response.end("slow down");
	} else if (path === "/big") {
		response.writeHead(200, { "content-type": html });
		response.end(`<p>${"x".repeat(pageBytes + 1000)}</p>`);
	} else if (path === "/data.json") {
		response.writeHead(200, { "content-type": "application/json" });
		response.end('{"a":1}');
	} else {
		response.writeHead(404);
		response.end();
	}
}

let server: Server;
let base: string;
const transport = nodeTransport();

beforeAll(async () => {
	server = createServer(route);
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
	server.closeAllConnections();
	await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("probeUrl", () => {
	it("reports status, content type, timing and the kept headers, and drops the others", async () => {
		const fact = await probeUrl(transport, `${base}/ok`, { now: clock });
		if (!fact.ok || !fact.value.readable) throw new Error("expected a probe");
		expect(fact.value).toMatchObject({
			status: 200,
			url: `${base}/ok`,
			contentType: html,
			redirects: [],
			headers: { "content-type": html, server: "test-server" },
		});
		expect(fact.value.timing.firstByteMs).toBeGreaterThan(0);
		expect(fact.value.timing.totalMs).toBeGreaterThanOrEqual(
			fact.value.timing.firstByteMs,
		);
		expect(Object.keys(fact.value.headers).sort()).toEqual([
			"content-type",
			"server",
		]);
		expect(fact.source).toEqual({
			label: "Playable URL",
			url: `${base}/ok`,
			readAt: "2026-12-12T12:00:00.000Z",
		});
	});

	it("keeps a 404 and a 503 as answers, with the status", async () => {
		for (const [path, status] of [
			["/missing", 404],
			["/broken", 503],
		] as const) {
			const fact = await probeUrl(transport, `${base}${path}`);
			expect(fact.ok && fact.value.readable && fact.value.status).toBe(status);
		}
		const broken = await probeUrl(transport, `${base}/broken`);
		expect(broken.ok && broken.value.readable && broken.value.headers).toEqual({
			"content-type": html,
			"retry-after": "120",
		});
	});

	it("records the redirect chain and the final address", async () => {
		const fact = await probeUrl(transport, `${base}/hop`);
		if (!fact.ok || !fact.value.readable) throw new Error("expected a probe");
		expect(fact.value.url).toBe(`${base}/ok`);
		expect(fact.value.redirects).toEqual([{ url: `${base}/hop`, status: 302 }]);
	});

	it("keeps the Cloudflare challenge header and the server name", async () => {
		const fact = await probeUrl(transport, `${base}/challenge`);
		if (!fact.ok || !fact.value.readable) throw new Error("expected a probe");
		expect(fact.value.status).toBe(403);
		expect(fact.value.headers).toMatchObject({
			"cf-mitigated": "challenge",
			server: "cloudflare",
		});
	});

	it("a redirect loop is an unavailable fact with the cause", async () => {
		const fact = await probeUrl(transport, `${base}/loop`);
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network", detail: "more than 5 redirects" },
		});
	});

	it("a slow answer past the timeout is a timeout", async () => {
		const fact = await probeUrl(transport, `${base}/slow`, { timeoutMs: 100 });
		expect(fact).toMatchObject({ ok: false, why: { reason: "timeout" } });
	});

	it("a refused connection is a network failure", async () => {
		const fact = await probeUrl(transport, "http://127.0.0.1:9/");
		expect(fact).toMatchObject({ ok: false, why: { reason: "network" } });
	});

	it("a browser's opaque answer is a fact that says the site answered and why nothing is readable", async () => {
		const opaque: Transport = {
			kind: "browser",
			get: async () => ({ readable: false, why: { reason: "browser-cors" } }),
			probe: async () => ({
				readable: false,
				why: { reason: "browser-cors" },
				answered: true,
				timing: { firstByteMs: 800, totalMs: 800 },
			}),
			loadImage: async () => ({
				kind: "failed",
				why: { reason: "browser-cors" },
			}),
		};
		const fact = await probeUrl(opaque, "https://example.com/");
		expect(fact).toMatchObject({
			ok: true,
			value: {
				readable: false,
				why: { reason: "browser-cors" },
				timing: { firstByteMs: 800, totalMs: 800 },
			},
		});
	});

	it("a failed probe in a browser (not answered) is unavailable", async () => {
		const offline: Transport = {
			kind: "browser",
			get: async () => ({ readable: false, why: { reason: "browser-cors" } }),
			probe: async () => ({
				readable: false,
				why: { reason: "network", detail: "the browser could not connect" },
				answered: false,
			}),
			loadImage: async () => ({
				kind: "failed",
				why: { reason: "browser-cors" },
			}),
		};
		const fact = await probeUrl(offline, "https://example.com/");
		expect(fact).toMatchObject({ ok: false, why: { reason: "network" } });
	});

	it("reads a recorded probe through the fixture transport", async () => {
		const fixture = FixtureTransport.fromRecordings([
			{
				url: "https://example.com/app",
				status: 200,
				headers: { "content-type": html, "set-cookie": "a=b" },
				finalUrl: "https://example.com/app/",
				redirects: [{ url: "https://example.com/app", status: 301 }],
				timing: { firstByteMs: 120, totalMs: 150 },
			},
		]);
		const fact = await probeUrl(fixture, "https://example.com/app", {
			now: clock,
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				url: "https://example.com/app/",
				status: 200,
				headers: { "content-type": html },
				timing: { firstByteMs: 120, totalMs: 150 },
			},
		});
	});
});

describe("getPage", () => {
	it("reads the status, content type and body of a page", async () => {
		const fact = await getPage(transport, `${base}/ok`, { now: clock });
		expect(fact).toMatchObject({
			ok: true,
			value: {
				url: `${base}/ok`,
				status: 200,
				contentType: html,
				body: "<title>Hello</title><p>Hi</p>",
				truncated: false,
			},
		});
	});

	it("follows redirects and reports the final address", async () => {
		const fact = await getPage(transport, `${base}/hop`);
		expect(fact.ok && fact.value.url).toBe(`${base}/ok`);
	});

	it("reads the body of a 401 and of a 404: they are answers", async () => {
		const login = await getPage(transport, `${base}/login`);
		expect(login.ok && login.value.status).toBe(401);
		expect(login.ok && login.value.body).toContain("password");
		const missing = await getPage(transport, `${base}/missing`);
		expect(missing.ok && missing.value.status).toBe(404);
	});

	it("reads the body of a bot-protection page", async () => {
		const fact = await getPage(transport, `${base}/challenge`);
		expect(fact.ok && fact.value.body).toContain("Just a moment");
		expect(fact.ok && fact.value.headers).toEqual({
			"content-type": html,
			server: "cloudflare",
			"cf-mitigated": "challenge",
		});
	});

	it("cuts a body over the size cap and says so", async () => {
		const fact = await getPage(transport, `${base}/big`);
		if (!fact.ok) throw new Error("expected a page");
		expect(fact.value.truncated).toBe(true);
		expect(fact.value.body.length).toBe(pageBytes);
	});

	it("a site that answers 429 gave an answer: the status says so, the rules decide", async () => {
		const fact = await getPage(transport, `${base}/limited`, { now: clock });
		expect(fact).toMatchObject({
			ok: true,
			value: { status: 429, headers: { "retry-after": "60" } },
		});
	});

	it("a timeout and a refused connection are unavailable facts", async () => {
		const slow = await getPage(transport, `${base}/slow`, { timeoutMs: 100 });
		expect(slow).toMatchObject({ ok: false, why: { reason: "timeout" } });
		const refused = await getPage(transport, "http://127.0.0.1:9/");
		expect(refused).toMatchObject({ ok: false, why: { reason: "network" } });
	});

	it("returns a non-HTML answer with its content type", async () => {
		const fact = await getPage(transport, `${base}/data.json`);
		expect(fact.ok && fact.value.contentType).toBe("application/json");
	});
});
