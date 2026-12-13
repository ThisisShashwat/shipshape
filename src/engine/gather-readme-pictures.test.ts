import { describe, expect, it } from "vitest";
import { summariseReadme } from "../analyse/readme.ts";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import type { ImageResult, Transport } from "../fetch/transport.ts";
import type { Fact } from "../model/fact.ts";
import type { ReadmeFacts } from "../model/facts.ts";
import { gather } from "./gather.ts";
import { readReadmePictures } from "./gather-readme-pictures.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

/** A transport that answers every picture with `result` and keeps the addresses it was asked for (synthetic). */
function counting(result: ImageResult): Transport & { asked: string[] } {
	const asked: string[] = [];
	return {
		kind: "node",
		asked,
		get: async () => ({ readable: false, why: { reason: "browser-cors" } }),
		probe: async () => ({
			readable: false,
			why: { reason: "browser-cors" },
			answered: true,
		}),
		loadImage: async (url) => {
			asked.push(url);
			return result;
		},
	};
}

const readerFor = (transport: Transport): Reader => ({
	// Nothing here reads GitHub: loading the pictures of a README must not need it.
	host: undefined as unknown as Reader["host"],
	github: undefined as unknown as Reader["github"],
	transport,
	run: limiter(3),
	now: clock,
	stopped: {},
});

const source = {
	label: "README",
	url: "https://github.com/o/r",
	readAt: "2026-12-12T12:00:00.000Z",
};

const readmeOf = (markdown: string): Fact<ReadmeFacts> => ({
	ok: true,
	value: {
		text: markdown,
		truncated: false,
		summary: summariseReadme(markdown),
	},
	source,
});

const missing: ImageResult = { kind: "failed", why: { reason: "not-found" } };

describe("readReadmePictures (hand-made READMEs)", () => {
	it("loads the first three pictures hosted at a web address, once each, and keeps each answer", async () => {
		const transport = counting(missing);
		const markdown = [
			"![badge](https://img.shields.io/badge/a-b-green)",
			"![a](https://e.com/a.png)",
			"![local](docs/shot.png)",
			"![a again](https://e.com/a.png)",
			"![b](//cdn.e.com/b.png)",
			"![c](http://e.com/c.png)",
			"![d](https://e.com/d.png)",
		].join("\n\n");
		const fact = await readReadmePictures(
			readerFor(transport),
			readmeOf(markdown),
		);
		expect(transport.asked).toEqual([
			"https://e.com/a.png",
			"https://cdn.e.com/b.png",
			"http://e.com/c.png",
		]);
		expect(fact).toMatchObject({ ok: true });
		expect(fact.ok && fact.value.map((picture) => picture.src)).toEqual([
			"https://e.com/a.png",
			"//cdn.e.com/b.png",
			"http://e.com/c.png",
		]);
		expect(
			fact.ok && fact.value.map(({ load }) => !load.ok && load.why.reason),
		).toEqual(["not-found", "not-found", "not-found"]);
	});

	it("gives each picture 10 seconds, so a host that never answers does not hold the check", async () => {
		const limits: (number | undefined)[] = [];
		const transport = counting(missing);
		const inner = transport.loadImage;
		transport.loadImage = (url, options) => {
			limits.push(options?.timeoutMs);
			return inner(url, options);
		};
		await readReadmePictures(
			readerFor(transport),
			readmeOf("![a](https://e.com/a.png)\n\n![b](https://e.com/b.png)\n"),
		);
		expect(limits).toEqual([10_000, 10_000]);
	});

	it("asks for nothing when the README has no picture at a web address", async () => {
		const transport = counting(missing);
		const fact = await readReadmePictures(
			readerFor(transport),
			readmeOf("# T\n\n![local](docs/shot.png)\n"),
		);
		expect(transport.asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: [] });
	});

	it("is unavailable, with the README's own reason, when the README could not be read", async () => {
		const transport = counting(missing);
		const fact = await readReadmePictures(readerFor(transport), {
			ok: false,
			why: { reason: "not-found" },
			source,
		});
		expect(transport.asked).toEqual([]);
		expect(fact).toMatchObject({ ok: false, why: { reason: "not-found" } });
	});

	it("does not ask for a picture at an address only one computer can reach, and says so", async () => {
		const transport = counting(missing);
		const fact = await readReadmePictures(
			readerFor(transport),
			readmeOf("![x](http://localhost:3000/shot.png)\n"),
		);
		expect(transport.asked).toEqual([]);
		expect(fact.ok && fact.value[0]?.load).toMatchObject({
			ok: false,
			why: {
				reason: "invalid-link",
				detail:
					"the picture link is a local or private address, which only works on one computer",
			},
		});
	});

	it("does not ask a host that shows files only to people signed in to it", async () => {
		const transport = counting(missing);
		const fact = await readReadmePictures(
			readerFor(transport),
			readmeOf(
				"![x](https://files.slack.com/files-pri/T0123-F0123/shot.png)\n",
			),
		);
		expect(transport.asked).toEqual([]);
		expect(fact.ok && fact.value[0]?.load).toMatchObject({
			ok: false,
			why: { reason: "forbidden" },
		});
	});

	it("keeps what a picture that loaded is", async () => {
		const png = Uint8Array.from(
			Buffer.from(
				"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
				"base64",
			),
		);
		const transport = counting({
			kind: "bytes",
			url: "https://e.com/a.png",
			status: 200,
			contentType: "image/png",
			bytes: png,
		});
		const fact = await readReadmePictures(
			readerFor(transport),
			readmeOf("![x](https://e.com/a.png)\n"),
		);
		expect(fact.ok && fact.value[0]?.load).toMatchObject({
			ok: true,
			value: {
				kind: "bytes",
				status: 200,
				file: { kind: "image", format: "png" },
			},
		});
	});
});

describe("gather on recorded repositories with pictures in the README", () => {
	async function gatherRecorded(slug: string) {
		const transport = await loadFixture(fixtureFolder(slug));
		const [owner, repo] = slug.split("__");
		const facts = await gather(
			{ codeUrl: `https://github.com/${owner}/${repo}`, playableUrl: "" },
			transport,
			{ now: clock },
		);
		return { facts, transport };
	}

	it("loads the three pictures of a README whose host no longer has them: each is not found", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		const pictures = facts.readmePictures;
		expect(
			pictures?.ok && pictures.value.map((picture) => picture.src),
		).toEqual([
			"http://7xt9n8.com2.z0.glb.clouddn.com/hiper-logo-512.png",
			"http://7xt9n8.com2.z0.glb.clouddn.com/hiper9.png",
			"http://7xt9n8.com2.z0.glb.clouddn.com/PerformanceTiming.png",
		]);
		expect(
			pictures?.ok &&
				pictures.value.map(({ load }) => !load.ok && load.why.reason),
		).toEqual(["not-found", "not-found", "not-found"]);
		expect(transport.unrecorded).toEqual([]);
	});

	it("loads the picture of a README that is a real PNG, and says its size", async () => {
		const { facts } = await gatherRecorded("Yogesh-9680__Todo-app");
		const pictures = facts.readmePictures;
		expect(pictures?.ok && pictures.value).toHaveLength(1);
		expect(pictures?.ok && pictures.value[0]?.load).toMatchObject({
			ok: true,
			value: {
				kind: "bytes",
				status: 200,
				contentType: "image/png",
				file: { kind: "image", format: "png", width: 1920, height: 1020 },
			},
		});
	});

	it("reads an empty list for a README with no picture at a web address", async () => {
		const { facts } = await gatherRecorded("SydX-pages__tuido");
		expect(facts.readmePictures).toMatchObject({ ok: true, value: [] });
	});
});
