import { describe, expect, it } from "vitest";
import type { ReadmeLink } from "../model/readme.ts";
import { addressesIn, findVideoLinks } from "./video-links.ts";

// Synthetic: made-up links and a made-up README, each holding one thing the finder looks at.
const link = (url: string, text = ""): ReadmeLink => ({
	url,
	text,
	bare: text === "",
});

const find = (
	readmeLinks: ReadmeLink[] = [],
	playableUrl = "https://o.github.io/r/",
	description = "",
) => findVideoLinks({ playableUrl, readmeLinks, description });

describe("addressesIn", () => {
	it("finds web addresses and drops the punctuation that ends a sentence", () => {
		expect(
			addressesIn(
				"See https://youtu.be/abc123, or (https://vimeo.com/76979871). Not ftp://x.com/a.",
			),
		).toEqual(["https://youtu.be/abc123", "https://vimeo.com/76979871"]);
	});

	it("finds none in a text without links", () => {
		expect(addressesIn("A tool that tracks things")).toEqual([]);
	});
});

describe("findVideoLinks", () => {
	it("finds no video among ordinary links", () => {
		expect(
			find([
				link("https://github.com/o/r", "source"),
				link("https://www.npmjs.com/package/x"),
				link("mailto:a@b.co"),
				link("not a link"),
			]),
		).toEqual([]);
	});

	it("takes YouTube and Vimeo for the hosts the guidelines name", () => {
		const found = find([
			link("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "Demo"),
			link("https://vimeo.com/76979871"),
		]);
		expect(
			found.map((item) => [item.host, item.basis, item.preferred]),
		).toEqual([
			["youtube.com", "video", true],
			["vimeo.com", "video", true],
		]);
		expect(found[0]).toMatchObject({
			where: "README",
			text: "Demo",
			demo: true,
		});
	});

	it("takes the Playable URL first, and a link once", () => {
		const youtube = "https://youtu.be/abc123";
		const found = find([link(youtube), link(`${youtube}/`)], youtube);
		expect(found).toHaveLength(1);
		expect(found[0]?.where).toBe("Playable URL");
	});

	it("reads a direct video file: its extension and where the format falls", () => {
		const found = find([
			link("https://example.com/demo.mp4"),
			link("https://example.com/demo.webm"),
			link("https://example.com/demo.mov"),
			link("https://example.com/demo.avi"),
			link("https://example.com/demo.MKV?dl=1"),
		]);
		expect(found.map((item) => [item.extension, item.format])).toEqual([
			["mp4", "preferred"],
			["webm", "preferred"],
			["mov", "warn"],
			["avi", "disallowed"],
			["mkv", "disallowed"],
		]);
		// a direct file on an ordinary site is on none of the named hosts
		expect(found.every((item) => !item.preferred)).toBe(true);
	});

	it("takes an mp4 kept in the repository, a GitHub attachment and a raw file for the hosts the guidelines name", () => {
		const found = find([
			link("https://github.com/o/r/blob/main/media/demo.mp4"),
			link("https://github.com/o/r/raw/main/demo.mp4"),
			link(
				"https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc",
			),
			link("https://raw.githubusercontent.com/o/r/main/demo.mp4"),
		]);
		expect(found).toHaveLength(4);
		expect(found.every((item) => item.preferred)).toBe(true);
	});

	it("does not take another file of the repository for a video", () => {
		expect(find([link("https://github.com/o/r/blob/main/README.md")])).toEqual(
			[],
		);
	});

	it("knows hosts that work but are not named: Loom, Streamable, Dropbox", () => {
		const found = find([
			link("https://www.loom.com/share/0123456789abcdef0123456789abcdef"),
			link("https://streamable.com/abc123"),
		]);
		expect(found.map((item) => [item.otherHost, item.preferred])).toEqual([
			["Loom", false],
			["Streamable", false],
		]);
	});

	describe("Google Drive", () => {
		it("a Drive link that says demo or video is the demo", () => {
			const found = find([
				link("https://drive.google.com/file/d/abc/view", "Demo video"),
			]);
			expect(found[0]).toMatchObject({ basis: "drive", demo: true });
		});

		it("a Drive link as the Playable URL is the demo", () => {
			const found = find([], "https://drive.google.com/file/d/abc/view");
			expect(found[0]).toMatchObject({
				basis: "drive",
				demo: true,
				where: "Playable URL",
			});
		});

		it("a Drive link with a video file name is the demo", () => {
			const named = find([
				link("https://drive.google.com/file/d/abc/demo.mp4"),
			]);
			expect(named[0]).toMatchObject({ demo: true, extension: "mp4" });
		});

		it("a Drive link with no such word is found, and is not taken for the demo", () => {
			const found = find([
				link("https://drive.google.com/file/d/abc/view", "Project report"),
			]);
			expect(found[0]).toMatchObject({ basis: "drive", demo: false });
		});

		it("a folder, or a file that is an archive, an installer or a document, is not a video, whatever the words or the place", () => {
			for (const address of [
				"https://drive.google.com/drive/folders/1AbC?usp=sharing",
				"https://drive.google.com/drive/u/0/folders/1AbC",
				"https://drive.google.com/file/d/abc/game.zip",
				"https://drive.google.com/file/d/abc/setup.EXE",
				"https://docs.google.com/file/d/abc/report.pdf",
			]) {
				expect(find([link(address, "Demo video")]), address).toEqual([]);
				expect(find([], address), address).toEqual([]);
			}
		});

		it("a Google Docs file is on the same footing; a Doc page is not a Drive file", () => {
			expect(
				find([link("https://docs.google.com/file/d/abc", "demo")])[0]?.basis,
			).toBe("drive");
			expect(
				find([link("https://docs.google.com/document/d/abc", "demo")]),
			).toEqual([]);
		});
	});

	describe("Discord and Slack files", () => {
		it("takes a file named like a video for a link that expires", () => {
			const found = find([
				link("https://cdn.discordapp.com/attachments/1/2/demo.mp4"),
				link("https://files.slack.com/files-pri/T1-F2/walkthrough"),
			]);
			expect(found.map((item) => item.basis)).toEqual(["expiring", "expiring"]);
		});

		it("leaves a Discord file that is not named like a video", () => {
			expect(
				find([
					link("https://cdn.discordapp.com/attachments/1/2/screenshot.png"),
				]),
			).toEqual([]);
		});
	});

	it("finds videos in the description too", () => {
		const found = find(
			[],
			"https://o.github.io/r/",
			"Watch it: https://youtu.be/abc123.",
		);
		expect(found).toHaveLength(1);
		expect(found[0]).toMatchObject({ where: "description", host: "youtu.be" });
	});
});
