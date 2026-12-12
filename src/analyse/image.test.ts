// Synthetic: every file here is built in `test-images.ts` from its byte layout.
import { describe, expect, it } from "vitest";
import { inspectImage } from "./image.ts";
import {
	apngFrames,
	gifFrames,
	isAvifSequence,
	svgMoves,
	webpFrames,
} from "./image-animation.ts";
import {
	avifBox,
	bmp,
	bytesOf,
	gif,
	html,
	jpeg,
	mp4,
	pdf,
	png,
	svg,
	webm,
	webp,
} from "./test-images.ts";

describe("inspectImage: images", () => {
	it.each([
		["a PNG", png(100, 100), "png", 100, 100],
		["a JPEG", jpeg(640, 480), "jpeg", 640, 480],
		["a GIF", gif(32, 16, 1), "gif", 32, 16],
		["a WebP", webp(300, 200), "webp", 300, 200],
		["a BMP", bmp(64, 48), "bmp", 64, 48],
		["an SVG with a size", svg(), "svg", 120, 80],
	])("reads %s", (_name, bytes, format, width, height) => {
		expect(inspectImage(bytes)).toMatchObject({
			kind: "image",
			format,
			width,
			height,
			animation: "still",
		});
	});

	it("reads an SVG that has only a view box", () => {
		const result = inspectImage(svg("", 'viewBox="0 0 400 100"'));
		expect(result).toMatchObject({ kind: "image", format: "svg", width: 400 });
	});

	it("knows an SVG with no size of its own", () => {
		const result = inspectImage(svg("", ""));
		expect(result).toMatchObject({ kind: "image", format: "svg" });
		expect(result).not.toHaveProperty("width");
	});

	it("names the format of an image a browser cannot show", () => {
		const tiff = bytesOf(
			[0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0],
			[3, 0],
			[0, 1, 3, 0, 1, 0, 0, 0, 90, 0, 0, 0],
			[1, 1, 3, 0, 1, 0, 0, 0, 40, 0, 0, 0],
			[0x06, 0x01, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0],
			[0, 0, 0, 0],
		);
		expect(inspectImage(tiff)).toMatchObject({
			kind: "image",
			format: "tiff",
			width: 90,
			height: 40,
		});
	});
});

describe("inspectImage: animation", () => {
	it("a GIF with one frame is still and counts it", () => {
		expect(inspectImage(gif(10, 10, 1))).toMatchObject({
			animation: "still",
			frames: 1,
		});
	});

	it("a GIF with two frames, or many, is animated", () => {
		expect(inspectImage(gif(10, 10, 2))).toMatchObject({
			animation: "animated",
			frames: 2,
		});
		expect(inspectImage(gif(10, 10, 40))).toMatchObject({
			animation: "animated",
			frames: 40,
		});
	});

	it("an APNG is animated and counts its frames; a PNG is still", () => {
		expect(inspectImage(png(50, 50, 3))).toMatchObject({
			format: "png",
			animation: "animated",
			frames: 3,
		});
		expect(inspectImage(png(50, 50))).toMatchObject({
			animation: "still",
			frames: 1,
		});
	});

	it("a WebP with the animation flag is animated; one without is still", () => {
		expect(inspectImage(webp(80, 60, 2))).toMatchObject({
			format: "webp",
			animation: "animated",
			frames: 2,
		});
		expect(inspectImage(webp(80, 60))).toMatchObject({ animation: "still" });
	});

	it("an AVIF sequence is animated; a still AVIF is not", () => {
		expect(inspectImage(avifBox(true))).toMatchObject({
			format: "avif",
			animation: "animated",
		});
		expect(inspectImage(avifBox(false))).toMatchObject({
			format: "avif",
			animation: "still",
		});
	});

	it("an SVG with animation elements or keyframes is animated", () => {
		expect(
			inspectImage(svg('<rect><animate attributeName="x" dur="1s"/></rect>')),
		).toMatchObject({ animation: "animated" });
		expect(
			inspectImage(svg("<style>@keyframes spin { to { opacity: 0 } }</style>")),
		).toMatchObject({ animation: "animated" });
		expect(inspectImage(svg("<rect/>"))).toMatchObject({ animation: "still" });
	});

	it("a JPEG and a BMP are always still", () => {
		expect(inspectImage(jpeg(10, 10))).toMatchObject({ animation: "still" });
		expect(inspectImage(bmp(10, 10))).toMatchObject({ animation: "still" });
	});
});

describe("inspectImage: not an image", () => {
	it.each([
		["a web page", html(), "html"],
		[
			"a web page after a byte-order mark and a blank line",
			bytesOf([0xef, 0xbb, 0xbf, 0x0a], [...html()]),
			"html",
		],
		["an MP4 video", mp4(), "video"],
		["a WebM video", webm(), "video"],
		["a PDF", pdf(), "pdf"],
		["plain text", new TextEncoder().encode("hello there"), "unknown"],
		[
			"a JSON error",
			new TextEncoder().encode('{"message":"Not Found"}'),
			"unknown",
		],
		["nothing", new Uint8Array(0), "unknown"],
	])("%s is %s", (_name, bytes, kind) => {
		expect(inspectImage(bytes)).toEqual({ kind });
	});

	it("does not take a page with an inline SVG for an image", () => {
		const page = new TextEncoder().encode(
			"<!doctype html><html><body><svg width=10 height=10></svg></body></html>",
		);
		expect(inspectImage(page)).toEqual({ kind: "html" });
	});
});

describe("inspectImage: damaged files", () => {
	it("keeps the format of a PNG cut after its signature, with no size", () => {
		const result = inspectImage(png(10, 10).subarray(0, 12));
		expect(result).toMatchObject({ kind: "image", format: "png" });
		expect(result).not.toHaveProperty("width");
	});

	it("keeps the format of a JPEG that is only its first bytes", () => {
		const result = inspectImage(bytesOf([0xff, 0xd8, 0xff, 0xe0, 0, 0]));
		expect(result).toMatchObject({ kind: "image", format: "jpeg" });
		expect(result).not.toHaveProperty("width");
	});

	it("says the animation of a GIF cut in the middle is unknown", () => {
		const whole = gif(10, 10, 1);
		const cut = whole.subarray(0, whole.length - 8);
		expect(inspectImage(cut)).toMatchObject({
			kind: "image",
			format: "gif",
			animation: "unknown",
		});
	});

	it("still sees a cut GIF has more than one frame when the second frame started", () => {
		const whole = gif(10, 10, 3);
		expect(inspectImage(whole.subarray(0, whole.length - 3))).toMatchObject({
			animation: "animated",
		});
	});
});

describe("the frame counters", () => {
	it("counts GIF frames past a local colour table", () => {
		const frame = [
			0x2c, 0, 0, 0, 0, 1, 0, 1, 0,
			// Flags: a local colour table of 2 entries.
			0x80, 0, 0, 0, 255, 255, 255, 0x02, 0x01, 0x00, 0x00,
		];
		const file = bytesOf(
			[...gif(1, 1, 0).subarray(0, 19)],
			frame,
			frame,
			[0x3b],
		);
		expect(gifFrames(file)).toEqual({ frames: 2, complete: true });
	});

	it("gives up on a block it does not know", () => {
		const file = bytesOf([...gif(1, 1, 0).subarray(0, 19)], [0x99]);
		expect(gifFrames(file)).toEqual({ frames: 0, complete: false });
	});

	it("gives up on a GIF shorter than its header", () => {
		expect(gifFrames(bytesOf([0x47, 0x49, 0x46]))).toEqual({
			frames: 0,
			complete: false,
		});
	});

	it("counts an APNG's frames from acTL and reads a PNG as one frame", () => {
		expect(apngFrames(png(5, 5, 7))).toEqual({ frames: 7, complete: true });
		expect(apngFrames(png(5, 5))).toEqual({ frames: 1, complete: true });
	});

	it("counts WebP frames and the animation flag", () => {
		expect(webpFrames(webp(9, 9, 3))).toEqual({
			frames: 3,
			complete: true,
			flagged: true,
		});
		expect(webpFrames(webp(9, 9))).toMatchObject({ flagged: false, frames: 0 });
	});

	it("finds avis as a compatible brand too", () => {
		const compatible = bytesOf(
			[0, 0, 0, 24],
			[0x66, 0x74, 0x79, 0x70],
			[0x61, 0x76, 0x69, 0x66],
			[0, 0, 0, 0],
			[0x6d, 0x69, 0x66, 0x31],
			[0x61, 0x76, 0x69, 0x73],
		);
		expect(isAvifSequence(compatible)).toBe(true);
		expect(isAvifSequence(avifBox(false))).toBe(false);
		expect(isAvifSequence(bytesOf([1, 2, 3]))).toBe(false);
	});

	it("finds SMIL and CSS motion in SVG text and nothing in plain shapes", () => {
		expect(svgMoves("<set attributeName='x'/>")).toBe(true);
		expect(svgMoves("<animateTransform/>")).toBe(true);
		expect(svgMoves("<g style='animation: spin 1s'/>")).toBe(true);
		expect(svgMoves("<rect/><text>settings</text>")).toBe(false);
	});
});
