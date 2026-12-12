import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type {
	ImageFile,
	ReadmePicture,
	ScreenshotFacts,
} from "../model/image.ts";
import { readmeLinkChecks } from "./readme-links.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Every README, file list and picture here is hand-made (synthetic).
const src = "https://example.com/shot.png";
const markdown = `# T\n\n![the app](${src})\n`;

const png: ImageFile = {
	kind: "image",
	format: "png",
	width: 300,
	height: 278,
	animation: "still",
};
const file = (found: ImageFile): ScreenshotFacts => ({
	kind: "bytes",
	url: src,
	status: 200,
	contentType: "image/png",
	size: 1000,
	file: found,
});

const loaded = (value: ScreenshotFacts, at = src): ReadmePicture => ({
	src: at,
	load: read(value),
});
const notLoaded = (why: Why, at = src): ReadmePicture => ({
	src: at,
	load: failed(why),
});

function check(
	text: string,
	pictures: ReadmePicture[],
	overrides: Partial<Facts> = {},
) {
	const run = readmeLinkChecks["README-IMAGE"];
	if (!run) throw new Error("no check README-IMAGE");
	return run(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "docs/shot.png")),
			readme: readmeOf(text),
			readmePictures: read(pictures),
			...overrides,
		}),
	);
}

const evidenceOf = (result: ReturnType<typeof check>) =>
	"evidence" in result ? (result.evidence[0]?.value ?? "") : "";

describe("README-IMAGE on a picture hosted elsewhere, loaded", () => {
	it("a picture that loads is met, and the evidence says what it is", () => {
		const result = check(markdown, [loaded(file(png))]);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README shows the project in 1 picture.",
		});
		expect(evidenceOf(result)).toBe(
			`${src} (loads, a PNG image, 300 × 278 pixels)`,
		);
	});

	it("an image a browser showed is met, with its size", () => {
		const result = check(markdown, [
			loaded({ kind: "loaded", width: 640, height: 480 }),
		]);
		expect(result.kind).toBe("met");
		expect(evidenceOf(result)).toContain("an image the browser showed");
	});

	it.each([
		["not found", { reason: "not-found" } as Why, "it was not found"],
		["refused", { reason: "forbidden" } as Why, "access was refused"],
		[
			"not reachable",
			{ reason: "timeout" } as Why,
			"the request took too long",
		],
	])("a picture that is %s does not show: not met", (_, why, words) => {
		const result = check(markdown, [notLoaded(why)]);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("1 picture that does not show"),
		});
		expect(evidenceOf(result)).toBe(`${src} (does not load: ${words})`);
		expect(result).toMatchObject({
			summary: expect.stringContaining(`${src} (${words})`),
		});
	});

	it.each([
		["a web page", { kind: "html" } as ImageFile, "a web page, not an image"],
		["a video", { kind: "video" } as ImageFile, "a video, not an image"],
		[
			"a download",
			{ kind: "unknown" } as ImageFile,
			"a file that is not an image",
		],
	])(
		"a link that answers with %s is not a picture: not met",
		(_, found, words) => {
			const result = check(markdown, [loaded(file(found))]);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(`(it is ${words})`),
			});
			expect(evidenceOf(result)).toBe(`${src} (is ${words})`);
		},
	);

	it("a browser that could not tell is not held against the README", () => {
		const result = check(
			markdown,
			[notLoaded({ reason: "browser-unreachable" })],
			{
				environment: { transport: "browser", hasToken: false },
			},
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README shows the project in 1 picture.",
		});
		expect(evidenceOf(result)).toContain("could not be loaded here");
	});

	it("a timeout is the picture's own failure from the command line, and unknown in a browser", () => {
		const timeout = [notLoaded({ reason: "timeout" })];
		expect(check(markdown, timeout).kind).toBe("notMet");
		expect(
			check(markdown, timeout, {
				environment: { transport: "browser", hasToken: false },
			}).kind,
		).toBe("met");
	});

	it("a picture that did not load beside one that shows is met, and the note names it", () => {
		const other = "https://example.com/gone.png";
		const result = check(`${markdown}\n![b](${other})\n`, [
			loaded(file(png)),
			notLoaded({ reason: "not-found" }, other),
		]);
		expect(result).toMatchObject({
			kind: "met",
			summary:
				"The README shows the project in 1 picture. 1 picture hosted elsewhere does not load: https://example.com/gone.png (it was not found).",
		});
	});

	it("a dead hosted picture beside a file of the repository that exists is met", () => {
		const result = check(`${markdown}\n![b](docs/shot.png)\n`, [
			notLoaded({ reason: "not-found" }),
		]);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(
				"1 picture hosted elsewhere does not load",
			),
		});
	});

	it("a dead hosted picture beside a missing file of the repository is not met, and names both", () => {
		const result = check(`${markdown}\n![b](docs/gone.png)\n`, [
			notLoaded({ reason: "not-found" }),
		]);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("2 pictures that do not show"),
		});
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"point at files that are not in the repository (docs/gone.png)",
			),
		});
	});

	it("a picture with no load beside it (after the first few) is met, as before", () => {
		const result = check(markdown, []);
		expect(result.kind).toBe("met");
		expect(evidenceOf(result)).toBe(
			`${src} (hosted elsewhere, not loaded by shipshape)`,
		);
	});

	it("a dead hosted picture with the file list unreadable cannot be judged against the local ones", () => {
		const result = check(
			`${markdown}\n![b](docs/shot.png)\n`,
			[notLoaded({ reason: "not-found" })],
			{ tree: failed({ reason: "timeout" }) },
		);
		expect(result.kind).toBe("unavailable");
	});

	it("is unavailable when the pictures could not be read at all", () => {
		const result = check(markdown, [], {
			readmePictures: failed({ reason: "timeout" }),
		});
		expect(result.kind).toBe("unavailable");
	});

	it("does not look at the pictures when the README has none", () => {
		expect(
			check("# T\n\nJust words.\n", [], {
				readmePictures: failed({ reason: "timeout" }),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: "The README has no picture of the project.",
		});
	});
});
