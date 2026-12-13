import { describe, expect, it } from "vitest";
import { parseCodeUrl } from "../analyse/url.ts";
import { acceptedForms } from "../catalogue/play-forms.ts";
import { projectTypes } from "../model/project-type.ts";
import { runCheck } from "./playable-facts.ts";
import { playableLinkChecks } from "./playable-link.ts";
import { read, repoFacts } from "./test-facts.ts";

// Every Playable URL here is made up (synthetic): each holds one thing a rule looks at.
const run = (
	id: string,
	url: string,
	types: Parameters<typeof runCheck>[3] = [],
	more: Parameters<typeof runCheck>[4] = {},
) => runCheck(playableLinkChecks, id, url, types, more);

const noLinks = ["", "   ", "not a link", "mailto:a@b.co", "my.site/play"];

describe("the link rules step aside when there is no web link", () => {
	it.each(
		Object.keys(playableLinkChecks).filter((id) => id !== "PLAY-URL-VALID"),
	)("%s", (id) => {
		for (const url of noLinks) {
			const result = run(id, url, ["web-app"]);
			expect(result.kind, `${id} on ${JSON.stringify(url)}`).toBe(
				"notApplicable",
			);
		}
	});
});

describe("PLAY-URL-VALID", () => {
	it("an https link is met", () => {
		expect(run("PLAY-URL-VALID", "https://app.example.com/play")).toMatchObject(
			{ kind: "met", evidence: [{ label: "Playable URL" }] },
		);
	});

	it("an http link is borderline: use https", () => {
		expect(run("PLAY-URL-VALID", "http://app.example.com/")).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("Use https://"),
		});
	});

	it("no link is not applicable: FIELD-PLAY-URL says so", () => {
		expect(run("PLAY-URL-VALID", "  ")).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("FIELD-PLAY-URL"),
		});
	});

	it("an address with no scheme fails and offers the https form", () => {
		const result = run("PLAY-URL-VALID", "my.site/play");
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The Playable URL has no https:// in front of it.",
		});
		expect(result).toMatchObject({
			evidence: [
				{ label: "Playable URL", value: "my.site/play" },
				{ label: "Did you mean", value: "https://my.site/play" },
			],
		});
	});

	it.each([
		["javascript:alert(1)", "does not start with http:// or https://"],
		["mailto:a@b.co", "does not start with http:// or https://"],
		["file:///c:/game.exe", "does not start with http:// or https://"],
		["data:text/html,hi", "does not start with http:// or https://"],
		["my cool game", "not a web link"],
	])("%j fails: %s", (url, words) => {
		expect(run("PLAY-URL-VALID", url)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(words),
		});
	});
});

describe("PLAY-NOT-LOCAL", () => {
	it.each([
		"http://localhost:3000/",
		"http://127.0.0.1:5173/",
		"http://192.168.1.20/app",
		"http://10.0.0.7/",
		"https://printer.local/",
		"https://intranet/app",
		"http://[::1]:8080/",
	])("%s fails", (url) => {
		expect(run("PLAY-NOT-LOCAL", url)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("only works on your own"),
		});
	});

	it.each([
		"https://app.example.com/",
		"https://o.github.io/r/",
		"http://8.8.8.8/",
	])("%s is met", (url) => {
		expect(run("PLAY-NOT-LOCAL", url).kind).toBe("met");
	});
});

describe("HOST-WEB-EPHEMERAL", () => {
	it.each([
		"https://abc123.ngrok-free.app/",
		"https://abc.trycloudflare.com/",
		"https://x.loca.lt/",
		"https://r-8080.app.github.dev/",
		"https://project.replit.dev/",
		"https://serveo.net/",
	])("%s fails", (url) => {
		expect(run("HOST-WEB-EPHEMERAL", url, ["web-app"])).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("stops working"),
		});
	});

	it.each([
		"https://o.github.io/r/",
		"https://app.vercel.app/",
		"https://replit.com/@a/b",
	])("%s is met", (url) => {
		expect(run("HOST-WEB-EPHEMERAL", url, ["web-app"]).kind).toBe("met");
	});
});

describe("HOST-NOTEBOOK", () => {
	it.each([
		"https://colab.research.google.com/drive/abc",
		"https://mybinder.org/v2/gh/o/r/HEAD",
		"https://nbviewer.org/github/o/r/blob/main/a.ipynb",
		"https://www.kaggle.com/code/a/b",
		"https://observablehq.com/@a/b",
	])("%s fails", (url) => {
		expect(run("HOST-NOTEBOOK", url)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("hosted notebook"),
		});
	});

	it.each([
		"https://o.github.io/r/",
		"https://www.kaggle.com/datasets/a/b",
		"https://app.example.com/",
	])("%s is met", (url) => {
		expect(run("HOST-NOTEBOOK", url).kind).toBe("met");
	});
});

describe("PLAY-NOT-REPO", () => {
	const code = parseCodeUrl("https://github.com/o/r");
	const withCode = { code };
	it.each([
		"https://github.com/o/r",
		"https://github.com/O/R/",
		"https://github.com/o/r.git",
		"https://github.com/o/r/tree/main/src",
		"https://github.com/o/r/blob/main/README.md",
		"https://www.github.com/o/r",
	])("%s is the repository: fails", (url) => {
		expect(run("PLAY-NOT-REPO", url, ["web-app"], withCode)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("not a way to try the project"),
		});
	});

	it.each([
		"https://o.github.io/r/",
		"https://github.com/o/other",
		"https://github.com/other/r",
		"https://app.example.com/",
	])("%s is not this repository: met", (url) => {
		expect(run("PLAY-NOT-REPO", url, ["web-app"], withCode).kind).toBe("met");
	});

	it.each([
		"https://github.com/o/r/releases",
		"https://github.com/o/r/releases/latest",
		"https://github.com/o/r/releases/tag/v1.0",
		"https://github.com/o/r/releases/download/v1.0/app.exe",
	])(
		"%s is a way to download: PLAY-NOT-SOURCE-RELEASE judges it, not this rule",
		(url) => {
			expect(run("PLAY-NOT-REPO", url, ["desktop-app"], withCode).kind).toBe(
				"met",
			);
		},
	);

	it.each([
		"https://github.com/o/r/issues",
		"https://github.com/o/r/wiki",
		"https://github.com/o/r/pull/3",
	])("%s is another page of the repository: fails", (url) => {
		expect(run("PLAY-NOT-REPO", url, ["web-app"], withCode).kind).toBe(
			"notMet",
		);
	});

	it("is not applied to a project that is only a contribution", () => {
		expect(
			run("PLAY-NOT-REPO", "https://github.com/o/r", ["contribution"], withCode)
				.kind,
		).toBe("notApplicable");
	});

	it("is applied when a contribution is also another type", () => {
		expect(
			run(
				"PLAY-NOT-REPO",
				"https://github.com/o/r",
				["contribution", "web-app"],
				withCode,
			).kind,
		).toBe("notMet");
	});

	it("a Code URL that is no repository link compares nothing and is met", () => {
		expect(
			run("PLAY-NOT-REPO", "https://github.com/o/r", ["web-app"], {
				code: parseCodeUrl("my project"),
				repo: read(repoFacts()),
			}).kind,
		).toBe("met");
	});

	it("another provider's repository page is the repository too", () => {
		const gitlab = parseCodeUrl("https://gitlab.com/g/p");
		expect(
			run("PLAY-NOT-REPO", "https://gitlab.com/g/p", ["cli"], { code: gitlab })
				.kind,
		).toBe("notMet");
	});
});

describe("PLAY-FORM", () => {
	it.each([
		["https://o.github.io/r/", "web-app"],
		["https://o.github.io/r/", "game-web"],
		["https://someone.itch.io/game", "game-download"],
		["https://github.com/o/r/releases/latest", "game-download"],
		["https://sprig.hackclub.com/gallery/abc", "game-platform"],
		["https://www.roblox.com/games/123/name", "game-roblox"],
		["https://apps.apple.com/us/app/name/id123456789", "mobile-app"],
		["https://testflight.apple.com/join/AbCdEf12", "mobile-app"],
		["https://github.com/o/r/releases/tag/v1", "desktop-app"],
		["https://www.npmjs.com/package/hiper", "cli"],
		["https://pypi.org/project/hiper/", "library"],
		[
			"https://addons.mozilla.org/en-US/firefox/addon/ublock-origin/",
			"browser-extension",
		],
		["https://modrinth.com/mod/sodium", "mod-plugin"],
		["https://hub.docker.com/r/library/nginx", "docker-image"],
		["https://github.com/o/r/releases/latest", "low-level"],
		["https://github.com/o/r", "hardware"],
		["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "hardware"],
	])("%s is accepted for %s", (url, type) => {
		const result = run("PLAY-FORM", url, [type as never]);
		expect(result.kind, JSON.stringify(result)).toBe("met");
	});

	it.each([
		["https://github.com/o/r", "web-app"],
		["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "web-app"],
		["https://www.npmjs.com/package/hiper", "web-app"],
		["https://o.github.io/r/", "library"],
		["https://o.github.io/r/", "desktop-app"],
		["https://github.com/o/r/releases/latest", "web-app"],
		["https://www.npmjs.com/package/x", "docker-image"],
		["https://colab.research.google.com/drive/abc", "web-app"],
		["https://drive.google.com/file/d/abc/view", "web-app"],
		// an itch.io page for a download, not any website
		["https://o.github.io/r/", "game-download"],
	])("%s is not accepted for %s", (url, type) => {
		const result = run("PLAY-FORM", url, [type as never]);
		expect(result.kind, JSON.stringify(result)).toBe("notMet");
	});

	it("names the form found and the forms accepted", () => {
		const result = run("PLAY-FORM", "https://github.com/o/r", ["web-app"]);
		expect(result).toMatchObject({
			summary: expect.stringContaining("a repository page"),
			evidence: [
				{ label: "Playable URL" },
				{ label: "Form of the link", value: "a repository page (github-repo)" },
				{
					label: "Accepted for web-app",
					value: "a hosted site or app",
				},
			],
		});
	});

	it("with two types, a form that fits either is accepted, and both lists are shown", () => {
		const fits = run(
			"PLAY-FORM",
			"https://discord.com/oauth2/authorize?client_id=1234567890123456789&scope=bot",
			["bot", "web-app"],
		);
		expect(fits.kind).toBe("met");
		const misses = run("PLAY-FORM", "https://github.com/o/r", [
			"bot",
			"web-app",
		]);
		expect(misses).toMatchObject({
			kind: "notMet",
			evidence: [
				{},
				{},
				{
					label: "Accepted for bot, web-app",
					value: "a bot invite link; a hosted site or app",
				},
			],
		});
	});

	it.each([
		["https://github.com/o/r/releases", "a GitHub release"],
		["https://gitlab.com/o/r/-/releases", "a GitLab release"],
		["https://codeberg.org/o/r/releases", "a Codeberg release"],
	])("a release link %s is named for its host: %s", (url, name) => {
		const result = run("PLAY-FORM", url, ["cli"]);
		expect(result).toMatchObject({
			kind: "met",
			summary: `The Playable URL is ${name}, an accepted form for cli.`,
		});
	});

	it("an unknown type cannot list the forms: not applicable until it is chosen", () => {
		expect(run("PLAY-FORM", "https://o.github.io/r/", [])).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("Choose the type"),
		});
	});

	it("every project type has accepted forms", () => {
		for (const type of projectTypes) {
			expect(acceptedForms[type].kinds.length, type).toBeGreaterThan(0);
		}
	});
});

describe("PLAY-NOT-VIDEO", () => {
	const video = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

	it("a link that is not a video is met", () => {
		expect(
			run("PLAY-NOT-VIDEO", "https://o.github.io/r/", ["web-app"]).kind,
		).toBe("met");
	});

	it.each([
		"web-app",
		"game-web",
		"game-download",
		"desktop-app",
		"cli",
		"library",
		"browser-extension",
		"bot",
		"mod-plugin",
		"docker-image",
		"contribution",
		"self-hosted",
	])("a video fails for a %s", (type) => {
		expect(run("PLAY-NOT-VIDEO", video, [type as never])).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("try the project itself"),
		});
	});

	it.each(["game-platform", "low-level", "mobile-app", "game-roblox"])(
		"a video is allowed for a %s",
		(type) => {
			expect(run("PLAY-NOT-VIDEO", video, [type as never]).kind).toBe("met");
		},
	);

	it("a video fails when one of two types does not allow it", () => {
		expect(run("PLAY-NOT-VIDEO", video, ["mobile-app", "web-app"]).kind).toBe(
			"notMet",
		);
	});

	it("a direct video file is a video too", () => {
		expect(
			run("PLAY-NOT-VIDEO", "https://example.com/demo.mp4", ["web-app"]).kind,
		).toBe("notMet");
	});

	it("with no type chosen a video is borderline: the type decides", () => {
		expect(run("PLAY-NOT-VIDEO", video, [])).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("choose the project type"),
		});
	});
});
