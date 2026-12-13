import { describe, expect, it } from "vitest";
import { png } from "../analyse/test-images.ts";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import { imagesFolder, loadFixture } from "../fetch/fixture-disk.ts";
import type { ImageResult, Transport } from "../fetch/transport.ts";
import type { Submission } from "../model/submission.ts";
import { readScreenshot } from "./gather-screenshot.ts";
import { neededFacts } from "./plan.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

function readerFor(transport: Transport): Reader {
	return {
		// Nothing here reads GitHub: the screenshot read must not need it.
		host: undefined as unknown as Reader["host"],
		github: undefined as unknown as Reader["github"],
		transport,
		run: limiter(3),
		now: clock,
		stopped: {},
	};
}

const submissionOf = (screenshotUrl?: string): Submission => ({
	codeUrl: "https://github.com/o/r",
	playableUrl: "https://o.github.io/r/",
	...(screenshotUrl === undefined ? {} : { screenshotUrl }),
});

const recorded = (url: string, bytes: Uint8Array, type: string): Recorded => ({
	url,
	status: 200,
	headers: { "content-type": type },
	bodyBase64: Buffer.from(bytes).toString("base64"),
});

/** A transport that answers every image with the same result: the browser's `loaded`, say. */
const answering = (result: ImageResult): Transport => ({
	kind: "browser",
	get: async () => ({ readable: false, why: { reason: "browser-cors" } }),
	probe: async () => ({
		readable: false,
		why: { reason: "browser-cors" },
		answered: true,
	}),
	loadImage: async () => result,
});

describe("what the rules need", () => {
	it("every project reads the screenshot, so gather asks before it knows the type", () => {
		for (const types of [[], ["web-app"], ["cli"], ["hardware"]] as const) {
			expect(neededFacts(types).has("screenshot"), types.join()).toBe(true);
		}
	});
});

describe("readScreenshot on recorded images", () => {
	const shot = "https://raw.githubusercontent.com/Durburz/interphase/master";

	it("loads a real PNG and says what it is", async () => {
		const transport = await loadFixture(imagesFolder);
		const fact = await readScreenshot(
			readerFor(transport),
			submissionOf(`${shot}/layout.png`),
		);
		expect(transport.requested).toEqual([`${shot}/layout.png`]);
		expect(fact).toMatchObject({
			ok: true,
			value: {
				kind: "bytes",
				status: 200,
				size: 18781,
				contentType: "image/png",
				file: {
					kind: "image",
					format: "png",
					width: 300,
					height: 278,
					animation: "still",
				},
			},
			source: { label: "Screenshot", readAt: "2026-12-12T12:00:00.000Z" },
		});
	});

	it("loads a real JPEG and keeps no pixels in the fact", async () => {
		const transport = await loadFixture(imagesFolder);
		const fact = await readScreenshot(
			readerFor(transport),
			submissionOf(`${shot}/yt2j71jr8lw01.jpg`),
		);
		expect(fact).toMatchObject({
			ok: true,
			value: { file: { format: "jpeg", width: 960, height: 421 } },
		});
		expect(JSON.stringify(fact).length).toBeLessThan(1000);
	});
});

describe("readScreenshot", () => {
	it("asks the normalised address once", async () => {
		const transport = FixtureTransport.fromRecordings([
			recorded("https://example.com/a.png", png(300, 200), "image/png"),
		]);
		await readScreenshot(
			readerFor(transport),
			submissionOf("  https://example.com/a.png  "),
		);
		expect(transport.requested).toEqual(["https://example.com/a.png"]);
	});

	it("keeps the transport's own time limit for the screenshot", async () => {
		const options: unknown[] = [];
		const transport: Transport = {
			...answering({ kind: "failed", why: { reason: "timeout" } }),
			loadImage: async (_url, given) => {
				options.push(given);
				return { kind: "failed", why: { reason: "timeout" } };
			},
		};
		await readScreenshot(
			readerFor(transport),
			submissionOf("https://example.com/a.png"),
		);
		expect(options).toEqual([undefined]);
	});

	it("says a web page served as an image is a web page", async () => {
		const page: Recorded = {
			url: "https://example.com/p.png",
			status: 200,
			headers: { "content-type": "image/png" },
			body: "<!doctype html><html><body>Sign in</body></html>",
		};
		const fact = await readScreenshot(
			readerFor(FixtureTransport.fromRecordings([page])),
			submissionOf(page.url),
		);
		expect(fact).toMatchObject({
			ok: true,
			value: { kind: "bytes", file: { kind: "html" } },
		});
	});

	it.each([
		["a missing image", 404, "not-found"],
		["a refusal", 403, "forbidden"],
		["a gone image", 410, "not-found"],
	])("explains %s", async (_name, status, reason) => {
		const transport = FixtureTransport.fromRecordings([
			{ url: "https://example.com/a.png", status, headers: {} },
		]);
		const fact = await readScreenshot(
			readerFor(transport),
			submissionOf("https://example.com/a.png"),
		);
		expect(fact).toMatchObject({ ok: false, why: { reason } });
	});

	it("keeps a browser's loaded image as its size alone", async () => {
		const fact = await readScreenshot(
			readerFor(answering({ kind: "loaded", width: 640, height: 480 })),
			submissionOf("https://example.com/a.png"),
		);
		expect(fact).toMatchObject({
			ok: true,
			value: { kind: "loaded", width: 640, height: 480 },
		});
	});

	it("keeps the reason an image could not be loaded", async () => {
		const fact = await readScreenshot(
			readerFor(
				answering({
					kind: "failed",
					why: { reason: "network", detail: "ENOTFOUND" },
				}),
			),
			submissionOf("https://example.invalid/a.png"),
		);
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network", detail: "ENOTFOUND" },
		});
	});

	it.each([
		[undefined, "no screenshot link"],
		["", "no screenshot link"],
		["   ", "no screenshot link"],
		["not a link", "not a web address"],
		["example.com/a.png", "no https://"],
		["ftp://example.com/a.png", "not an http or https link"],
		["blob:https://example.com/4e1f", "only works in the browser that made it"],
		["data:image/png;base64,iVBORw0KGgo=", "inside the text of the link"],
		["file:///C:/shot.png", "only works on the computer"],
		["http://localhost:3000/a.png", "local or private address"],
		["http://192.168.1.5/a.png", "local or private address"],
	])("does not ask for %j", async (text, detail) => {
		const transport = FixtureTransport.fromRecordings([]);
		const fact = await readScreenshot(readerFor(transport), submissionOf(text));
		expect(transport.requested).toEqual([]);
		expect(fact).toMatchObject({ ok: false, why: { reason: "invalid-link" } });
		if (!fact.ok && fact.why.reason === "invalid-link") {
			expect(fact.why.detail).toContain(detail);
		}
	});

	it("does not ask a host that shows files only to people signed in to it", async () => {
		const transport = FixtureTransport.fromRecordings([]);
		const fact = await readScreenshot(
			readerFor(transport),
			submissionOf("https://files.slack.com/files-pri/T1-F2/shot.png"),
		);
		expect(transport.requested).toEqual([]);
		expect(fact).toMatchObject({ ok: false, why: { reason: "forbidden" } });
	});

	it("is not stopped by a GitHub rate limit that is already in force", async () => {
		const transport = FixtureTransport.fromRecordings([
			recorded("https://example.com/a.png", png(300, 200), "image/png"),
		]);
		const reader = readerFor(transport);
		reader.stopped.why = { reason: "rate-limited" };
		const fact = await readScreenshot(
			reader,
			submissionOf("https://example.com/a.png"),
		);
		expect(fact.ok).toBe(true);
	});
});
