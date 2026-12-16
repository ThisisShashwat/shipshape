import { describe, expect, it } from "vitest";
import type { ReadmeImage } from "../model/readme.ts";
import {
	isLogoPicture,
	pictureAddress,
	picturesToLoad,
} from "./readme-pictures.ts";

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

describe("isLogoPicture", () => {
	// The file names are those of recent small public READMEs whose only picture was one of these (hand-copied).
	it.each([
		"assets/logo.svg",
		"./assets/icon.png",
		"icon-192.png",
		"docs/img/logo.jpg",
		"images/readme/logo-black.png",
		"docs/static/Logo.SVG",
		"docs/assets/supla-logo.svg",
		"assets/mee-know-icon.png",
		"media/orpheus-icon.png",
		"custom_components/gestagua/brand/icon@2x.png",
		"skills/arduino-cli-suite/assets/icon-small.svg",
		"img/logo-mark.svg",
		"docs/logo_light.png",
		"assets/banner.svg",
		"docs/images/banner.webp",
		"assets/banner-v4.4.0.png",
		"images/mobile-ma-banner.png",
		".assets/img/docker-header.png",
		"https://i.postimg.cc/Y9H4z2RV/BC_Final_Header.png",
		"https://raw.githubusercontent.com/o/r/main/assets/favicon.png",
		"./BatNoSpawning/pack.png",
		"docs/mark.png",
		"src/AppIcon.png",
		"assets/Logo%20Dark.png",
		"https://example.com/logo.png?raw=true",
	])("%s is a logo or a banner", (src) => {
		expect(isLogoPicture(src)).toBe(true);
	});

	it.each([
		"docs/screenshot.png",
		"assets/screenshots/home.png",
		"images/demo.gif",
		"docs/images/dashboard.png",
		"1.png",
		"assets/gameplay-1.png",
		"docs/assets/multi-entity-tile-anatomy.png",
		"icon-preview.png",
		"assets/banner-screenshot.png",
		"assets/header-demo.gif",
		"docs/logo-ui.png",
		"assets/iconography.png",
		"docs/headers-and-footers.png",
		"assets/packs-list.png",
		"assets/benchmark.png",
		"https://raw.githubusercontent.com/o/logo/main/docs/overview.png",
		"https://user-images.githubusercontent.com/1/186118455-d1a2c167.png",
		"docs/pack-contents.png",
		"https://example.com/img/brand.png#logo",
		"assets/100%view.png",
	])("%s is not", (src) => {
		expect(isLogoPicture(src)).toBe(false);
	});

	it("reads the file name and not the folders: a screenshot kept in a folder called icons or logo is a screenshot", () => {
		expect(isLogoPicture("docs/logo/app-window.png")).toBe(false);
		expect(isLogoPicture("icons/preview.png")).toBe(false);
	});

	it("reads a malformed escape as written", () => {
		expect(isLogoPicture("assets/100%logo.png")).toBe(true);
	});
});
