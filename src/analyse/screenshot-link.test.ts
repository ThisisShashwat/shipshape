// Synthetic: the links are made up for the shape they show.
import { describe, expect, it } from "vitest";
import { viewerPages } from "../catalogue/screenshot-links.ts";
import type { CodeRepo } from "../model/code-url.ts";
import {
	expiryOf,
	extensionOf,
	inOwnRepository,
	notAnImageByName,
	readShotLink,
	signedInHostOf,
	viewerPageOf,
} from "./screenshot-link.ts";
import { parseWebUrl, type WebUrl } from "./url.ts";

function web(address: string): WebUrl {
	const parsed = parseWebUrl(address);
	if (!parsed.ok) throw new Error(`not a web link: ${address}`);
	return parsed.value;
}

describe("readShotLink", () => {
	it.each([
		["", "empty"],
		["   ", "empty"],
		["https://o.github.io/r/shot.png", "web"],
		["http://example.com/a.png", "web"],
		["blob:https://example.com/4e1f", "local"],
		["data:image/png;base64,iVBORw0KGgo=", "local"],
		["file:///C:/Users/me/shot.png", "local"],
		["example.com/shot.png", "invalid"],
		["ftp://example.com/shot.png", "invalid"],
		["my screenshot.png", "invalid"],
	])("reads %j as %s", (text, kind) => {
		expect(readShotLink(text).kind).toBe(kind);
	});

	it("names the scheme of a local link", () => {
		expect(readShotLink("blob:https://example.com/4e1f")).toEqual({
			kind: "local",
			scheme: "blob",
		});
		expect(readShotLink("DATA:image/gif;base64,R0lGOD")).toEqual({
			kind: "local",
			scheme: "data",
		});
	});

	it("suggests https:// for an address without a scheme", () => {
		expect(readShotLink("example.com/shot.png")).toMatchObject({
			kind: "invalid",
			problem: "missing-scheme",
			suggestion: "https://example.com/shot.png",
		});
	});
});

describe("extensionOf and notAnImageByName", () => {
	it.each([
		["https://example.com/a/shot.PNG", "png"],
		["https://example.com/a/shot.png?size=big", "png"],
		["https://example.com/a/b", undefined],
		["https://example.com/a/.hidden", undefined],
		["https://example.com/a/ends.", undefined],
		["https://example.com/a.b/c", undefined],
	])("%s has the extension %s", (address, extension) => {
		expect(extensionOf(web(address))).toBe(extension);
	});

	it.each([
		["https://example.com/demo.mp4", "mp4"],
		["https://example.com/demo.MOV", "mov"],
		["https://example.com/demo.webm", "webm"],
		["https://example.com/paper.pdf", "pdf"],
		["https://example.com/shot.png", undefined],
		["https://example.com/shot.gif", undefined],
		["https://example.com/shot", undefined],
	])("%s is not an image by name: %s", (address, found) => {
		expect(notAnImageByName(web(address))).toBe(found);
	});
});

describe("viewerPageOf", () => {
	it("knows every viewer page of the catalogue, and none of its images", () => {
		for (const page of viewerPages) {
			for (const address of page.examples) {
				expect(viewerPageOf(web(address))?.label, address).toBe(page.label);
			}
			for (const address of page.images) {
				expect(viewerPageOf(web(address)), address).toBeUndefined();
			}
		}
	});

	it.each([
		"https://example.com/shot.png",
		"https://o.github.io/r/shot.png",
		"https://github.com/o/r",
		"https://github.com/o/r/tree/main/docs",
		"https://imgur.com/",
		"https://i.imgur.com/aBcDeF1.png",
	])("does not take %s for a viewer page", (address) => {
		expect(viewerPageOf(web(address))).toBeUndefined();
	});

	it("takes a Dropbox link that asks for the file as the image", () => {
		expect(
			viewerPageOf(web("https://www.dropbox.com/s/abc/shot.png?dl=1")),
		).toBeUndefined();
		expect(
			viewerPageOf(web("https://www.dropbox.com/s/abc/shot.png?dl=0")),
		).toBeDefined();
	});

	it("tells the person how to get the image", () => {
		expect(
			viewerPageOf(web("https://github.com/o/r/blob/main/shot.png"))?.how,
		).toContain("Raw");
	});
});

describe("expiryOf", () => {
	it.each([
		["https://cdn.discordapp.com/attachments/1/2/shot.png", "Discord file"],
		[
			"https://cdn.discordapp.com/attachments/1/2/shot.png?ex=65&is=64&hm=abc",
			"Discord file",
		],
		["https://media.discordapp.net/attachments/1/2/shot.png", "Discord file"],
		["https://files.slack.com/files-pri/T1-F2/shot.png", "Slack file"],
		[
			"https://b.s3.amazonaws.com/shot.png?X-Amz-Signature=ab&X-Amz-Expires=300",
			"a signed link (x-amz-expires)",
		],
		[
			"https://storage.googleapis.com/b/shot.png?X-Goog-Signature=ab",
			"a signed link (x-goog-signature)",
		],
		[
			"https://d1.cloudfront.net/shot.png?Expires=1&Signature=ab",
			"a signed link (expires and signature)",
		],
		["https://example.com/shot.png?ex=1", undefined],
		["https://example.com/shot.png?Expires=1", undefined],
		["https://raw.githubusercontent.com/o/r/main/shot.png", undefined],
		["https://i.imgur.com/aBcDeF1.png", undefined],
	])("%s expires: %s", (address, why) => {
		expect(expiryOf(web(address))).toBe(why);
	});
});

describe("signedInHostOf", () => {
	it("finds a Slack file and nothing else", () => {
		expect(
			signedInHostOf(web("https://files.slack.com/files-pri/T/F/a.png")),
		).toBe("Slack file");
		expect(
			signedInHostOf(web("https://cdn.discordapp.com/a.png")),
		).toBeUndefined();
	});
});

describe("inOwnRepository", () => {
	const repo: CodeRepo = {
		provider: "github",
		host: "github.com",
		owner: "Octo",
		name: "Cat",
		url: "https://github.com/Octo/Cat",
		notes: [],
	};
	it.each([
		["https://raw.githubusercontent.com/octo/cat/main/docs/a.png", true],
		["https://raw.githubusercontent.com/Octo/Cat/refs/heads/main/a.png", true],
		["https://github.com/octo/cat/raw/main/a.png", true],
		["https://github.com/octo/cat/blob/main/a.png?raw=true", true],
		["https://github.com/octo/cat/blob/main/a.png", false],
		["https://octo.github.io/cat/assets/a.png", true],
		["https://octo.github.io/other/a.png", false],
		["https://someone.github.io/cat/a.png", false],
		["https://raw.githubusercontent.com/other/cat/main/a.png", false],
		["https://raw.githubusercontent.com/octo/other/main/a.png", false],
		["https://example.com/octo/cat/a.png", false],
		["https://i.imgur.com/aBcDeF1.png", false],
	])("%s: %s", (address, own) => {
		expect(inOwnRepository(web(address), repo)).toBe(own);
	});

	it("counts the user site of an account as its own repository", () => {
		const userSite: CodeRepo = { ...repo, name: "octo.github.io" };
		expect(
			inOwnRepository(web("https://octo.github.io/img/a.png"), userSite),
		).toBe(true);
	});

	it("reads no other host's repository", () => {
		const gitlab: CodeRepo = {
			...repo,
			provider: "gitlab",
			host: "gitlab.com",
		};
		expect(
			inOwnRepository(
				web("https://raw.githubusercontent.com/octo/cat/main/a.png"),
				gitlab,
			),
		).toBe(false);
	});
});
