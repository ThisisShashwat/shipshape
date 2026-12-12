// The recordings in these tests are synthetic: made by hand to exercise the transport, not recorded from a site.
import { describe, expect, it } from "vitest";
import {
	type FixtureIndex,
	FixtureTransport,
	type Recorded,
} from "./fixture.ts";

function transport(
	recordings: Record<string, Recorded>,
	kind?: "browser" | "node",
) {
	const index: FixtureIndex = {};
	const files: Record<string, string> = {};
	Object.entries(recordings).forEach(([url, recorded], position) => {
		const file = `${position}.json`;
		index[url] = file;
		files[file] = JSON.stringify(recorded);
	});
	return new FixtureTransport(index, async (file) => files[file] ?? "", kind);
}

const page: Recorded = {
	url: "https://example.com/a",
	status: 200,
	headers: { "content-type": "text/html" },
	body: "<p>hi</p>",
};

describe("FixtureTransport.get", () => {
	it("replays the recorded response and fills what a recording may leave out", async () => {
		const result = await transport({ [page.url]: page }).get(page.url);
		expect(result).toEqual({
			readable: true,
			url: page.url,
			status: 200,
			headers: { "content-type": "text/html" },
			body: "<p>hi</p>",
			truncated: false,
			redirects: [],
			timing: { firstByteMs: 0, totalMs: 0 },
		});
	});

	it("replays a base64 body as bytes for a binary read, and a text body too", async () => {
		const sheet: Recorded = {
			url: "https://example.com/book.xlsx",
			status: 200,
			headers: {},
			bodyBase64: btoa(String.fromCharCode(0x50, 0x4b, 0x03, 0x04, 0xff)),
		};
		const result = await transport({
			[sheet.url]: sheet,
			[page.url]: page,
		}).get(sheet.url, { binary: true });
		expect(result).toMatchObject({ readable: true, body: "" });
		expect(result.readable && [...(result.bytes ?? [])]).toEqual([
			0x50, 0x4b, 0x03, 0x04, 0xff,
		]);
		const text = await transport({ [page.url]: page }).get(page.url, {
			binary: true,
		});
		expect(text.readable && new TextDecoder().decode(text.bytes)).toBe(
			"<p>hi</p>",
		);
	});

	it("replays the final address, the redirect chain, the timing and a truncated body", async () => {
		const redirected: Recorded = {
			url: "http://example.com/a",
			finalUrl: "https://example.com/b",
			status: 200,
			headers: {},
			body: "cut",
			truncated: true,
			redirects: [{ url: "http://example.com/a", status: 301 }],
			timing: { firstByteMs: 120, totalMs: 300 },
		};
		const result = await transport({ [redirected.url]: redirected }).get(
			redirected.url,
		);
		expect(result).toMatchObject({
			readable: true,
			url: "https://example.com/b",
			truncated: true,
			redirects: [{ url: "http://example.com/a", status: 301 }],
			timing: { firstByteMs: 120, totalMs: 300 },
		});
	});

	it("replays a recorded error status as a readable answer", async () => {
		const missing: Recorded = {
			url: "https://example.com/x",
			status: 404,
			headers: {},
			body: "no",
		};
		const result = await transport({ [missing.url]: missing }).get(missing.url);
		expect(result).toMatchObject({ readable: true, status: 404, body: "no" });
	});

	it("replays a recorded failure", async () => {
		const failed: Recorded = {
			url: "https://example.com/x",
			status: 0,
			headers: {},
			error: { reason: "timeout" },
		};
		expect(await transport({ [failed.url]: failed }).get(failed.url)).toEqual({
			readable: false,
			why: { reason: "timeout" },
		});
	});
});

describe("FixtureTransport.probe", () => {
	it("answers with the status, headers, chain and timing, and no body", async () => {
		const result = await transport({ [page.url]: page }).probe(page.url);
		expect(result).toEqual({
			readable: true,
			url: page.url,
			status: 200,
			headers: { "content-type": "text/html" },
			redirects: [],
			timing: { firstByteMs: 0, totalMs: 0 },
		});
	});

	it("replays a failure as an unanswered probe", async () => {
		const failed: Recorded = {
			url: "https://example.com/x",
			status: 0,
			headers: {},
			error: { reason: "network", detail: "ENOTFOUND" },
		};
		expect(await transport({ [failed.url]: failed }).probe(failed.url)).toEqual(
			{
				readable: false,
				why: { reason: "network", detail: "ENOTFOUND" },
				answered: false,
			},
		);
	});
});

describe("FixtureTransport.loadImage", () => {
	const image = (extra: Partial<Recorded>): Recorded => ({
		url: "https://example.com/i.png",
		status: 200,
		headers: { "content-type": "image/png" },
		...extra,
	});

	it("decodes a base64 body into bytes with the content type", async () => {
		const recorded = image({
			bodyBase64: btoa(String.fromCharCode(137, 80, 78, 71)),
		});
		const result = await transport({ [recorded.url]: recorded }).loadImage(
			recorded.url,
		);
		expect(result).toEqual({
			kind: "bytes",
			url: recorded.url,
			status: 200,
			contentType: "image/png",
			bytes: Uint8Array.from([137, 80, 78, 71]),
		});
	});

	it("turns a text body into bytes (an SVG)", async () => {
		const recorded = image({
			headers: { "content-type": "image/svg+xml" },
			body: "<svg/>",
		});
		const result = await transport({ [recorded.url]: recorded }).loadImage(
			recorded.url,
		);
		expect(
			result.kind === "bytes" && new TextDecoder().decode(result.bytes),
		).toBe("<svg/>");
	});

	it("explains a failing status and a recorded failure", async () => {
		const missing = image({ status: 404 });
		expect(
			await transport({ [missing.url]: missing }).loadImage(missing.url),
		).toEqual({
			kind: "failed",
			why: { reason: "not-found" },
		});
		const broken = image({ status: 500 });
		expect(
			await transport({ [broken.url]: broken }).loadImage(broken.url),
		).toEqual({
			kind: "failed",
			why: { reason: "network", detail: "the server answered 500" },
		});
		const failed = image({ status: 0, error: { reason: "timeout" } });
		expect(
			await transport({ [failed.url]: failed }).loadImage(failed.url),
		).toEqual({
			kind: "failed",
			why: { reason: "timeout" },
		});
	});
});

describe("FixtureTransport bookkeeping", () => {
	it("fails loudly on a request nobody recorded, and lists it", async () => {
		const fixture = transport({ [page.url]: page });
		await expect(fixture.get("https://example.com/other")).rejects.toThrow(
			"FixtureTransport: no recorded response for https://example.com/other",
		);
		await expect(fixture.probe("https://example.com/third")).rejects.toThrow();
		expect(fixture.unrecorded).toEqual([
			"https://example.com/other",
			"https://example.com/third",
		]);
	});

	it("lists every request in order, recorded or not", async () => {
		const fixture = transport({ [page.url]: page });
		await fixture.get(page.url);
		await fixture.get("https://example.com/none").catch(() => undefined);
		await fixture.probe(page.url);
		expect(fixture.requested).toEqual([
			page.url,
			"https://example.com/none",
			page.url,
		]);
	});

	it("can be built in memory from recordings, each found by its own address", async () => {
		const second: Recorded = {
			url: "https://example.com/b",
			status: 200,
			headers: {},
			body: "two",
		};
		const fixture = FixtureTransport.fromRecordings([page, second], "browser");
		expect(fixture.kind).toBe("browser");
		expect(await fixture.get(second.url)).toMatchObject({
			readable: true,
			body: "two",
		});
		expect(await fixture.get(page.url)).toMatchObject({
			readable: true,
			body: "<p>hi</p>",
		});
	});

	it("is a Node transport unless told otherwise", () => {
		expect(transport({}).kind).toBe("node");
		expect(transport({}, "browser").kind).toBe("browser");
	});
});
