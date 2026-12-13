import { describe, expect, it } from "vitest";
import type { ReadmeImage } from "../model/readme.ts";
import { pictureAddress, picturesToLoad } from "./readme-pictures.ts";

// Every image here is hand-made (synthetic).
const image = (src: string, rest: Partial<ReadmeImage> = {}): ReadmeImage => ({
	src,
	alt: "",
	badge: false,
	html: false,
	...rest,
});

describe("pictureAddress", () => {
	it.each([
		["https://example.com/a.png", "https://example.com/a.png"],
		["http://example.com/a.png", "http://example.com/a.png"],
		["  https://example.com/a.png  ", "https://example.com/a.png"],
		["HTTPS://EXAMPLE.COM/a.png", "HTTPS://EXAMPLE.COM/a.png"],
		["//cdn.example.com/a.png", "https://cdn.example.com/a.png"],
		// A file page of a repository is shown by GitHub from the file itself.
		[
			"https://github.com/o/r/blob/main/icon.png",
			"https://github.com/o/r/raw/main/icon.png",
		],
		[
			"https://www.github.com/o/r/blob/main/docs/a b.png?raw=true",
			"https://www.github.com/o/r/raw/main/docs/a b.png?raw=true",
		],
		[
			"https://github.com/o/r/raw/main/icon.png",
			"https://github.com/o/r/raw/main/icon.png",
		],
		[
			"https://github.com/o/r/tree/main/docs",
			"https://github.com/o/r/tree/main/docs",
		],
		[
			"https://gist.github.com/o/r/blob/x.png",
			"https://gist.github.com/o/r/blob/x.png",
		],
		[
			"https://example.com/o/r/blob/main/a.png",
			"https://example.com/o/r/blob/main/a.png",
		],
		["docs/shot.png", undefined],
		["/docs/shot.png", undefined],
		["./shot.png", undefined],
		["data:image/png;base64,AAAA", undefined],
		["blob:https://example.com/1234", undefined],
		["file:///C:/shot.png", undefined],
		["", undefined],
	])("%s gives %s", (src, expected) => {
		expect(pictureAddress(src)).toBe(expected);
	});
});

describe("picturesToLoad", () => {
	it("takes pictures hosted at a web address, in the order of the README", () => {
		expect(
			picturesToLoad([
				image("https://example.com/a.png"),
				image("//cdn.example.com/b.png"),
			]),
		).toEqual([
			{
				src: "https://example.com/a.png",
				address: "https://example.com/a.png",
			},
			{
				src: "//cdn.example.com/b.png",
				address: "https://cdn.example.com/b.png",
			},
		]);
	});

	it("leaves out badges, files of the repository and data links", () => {
		expect(
			picturesToLoad([
				image("https://img.shields.io/badge/a-b-green", { badge: true }),
				image("docs/shot.png", { localPath: "docs/shot.png" }),
				image("data:image/png;base64,AAAA"),
				image("https://example.com/real.png"),
			]).map((target) => target.src),
		).toEqual(["https://example.com/real.png"]);
	});

	it("takes the first three only", () => {
		const images = [1, 2, 3, 4, 5].map((n) => image(`https://e.com/${n}.png`));
		expect(picturesToLoad(images).map((target) => target.src)).toEqual([
			"https://e.com/1.png",
			"https://e.com/2.png",
			"https://e.com/3.png",
		]);
	});

	it("asks for a source repeated in the README once, and it counts once", () => {
		const images = [
			image("https://e.com/1.png"),
			image("https://e.com/1.png"),
			image("https://e.com/2.png"),
			image("https://e.com/3.png"),
			image("https://e.com/4.png"),
		];
		expect(picturesToLoad(images).map((target) => target.src)).toEqual([
			"https://e.com/1.png",
			"https://e.com/2.png",
			"https://e.com/3.png",
		]);
	});

	it("gives nothing for a README with no hosted picture", () => {
		expect(picturesToLoad([])).toEqual([]);
		expect(picturesToLoad([image("a.png", { localPath: "a.png" })])).toEqual(
			[],
		);
	});
});
