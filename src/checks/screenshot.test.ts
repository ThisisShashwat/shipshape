// Synthetic: the facts of each case are made by hand; the recorded images are run through the engine in
// src/engine/screenshot-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { ImageFile, ScreenshotFacts } from "../model/image.ts";
import type { Outcome } from "../model/outcome.ts";
import { screenshotChecks } from "./screenshot.ts";
import { contextOf, failed, fullSubmission, read } from "./test-facts.ts";

const stillPng: ImageFile = {
	kind: "image",
	format: "png",
	width: 1280,
	height: 720,
	animation: "still",
	frames: 1,
};

const bytes = (
	file: ImageFile,
	more: Partial<Extract<ScreenshotFacts, { kind: "bytes" }>> = {},
): ScreenshotFacts => ({
	kind: "bytes",
	url: "https://o.github.io/r/shot.png",
	status: 200,
	contentType: "image/png",
	size: 84_000,
	file,
	...more,
});

const browser: Partial<Facts> = {
	environment: { transport: "browser", hasToken: false },
};

function run(
	id: string,
	screenshotUrl: string | undefined,
	screenshot?: Facts["screenshot"],
	more: Partial<Facts> = {},
): Outcome {
	const check = screenshotChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	const submission = {
		...fullSubmission,
		...(screenshotUrl === undefined
			? { screenshotUrl: undefined }
			: { screenshotUrl }),
	};
	return check(
		contextOf({
			submission,
			...(screenshot === undefined ? {} : { screenshot }),
			...more,
		}),
	);
}

const url = "https://o.github.io/r/shot.png";
const ok = (file: ImageFile, more = {}) => read(bytes(file, more));

/** Every result but a step aside says what it found. */
function expectEvidence(outcome: Outcome) {
	if (outcome.kind !== "notApplicable") {
		expect(outcome.evidence.length).toBeGreaterThan(0);
	}
}

const noLink = [undefined, "", "   "];
const notWebLinks = [
	"blob:https://example.com/4e1f",
	"not a link",
	"ftp://x.com/a.png",
];

describe("every screenshot rule", () => {
	const ids = Object.keys(screenshotChecks);

	it("steps aside when no screenshot link was given, once, naming FIELD-SHOT", () => {
		for (const id of ids) {
			for (const text of noLink) {
				const outcome = run(id, text);
				expect(outcome, `${id} ${JSON.stringify(text)}`).toMatchObject({
					kind: "notApplicable",
					summary: expect.stringContaining("FIELD-SHOT"),
				});
			}
		}
	});

	it("gives evidence whenever it does not step aside", () => {
		for (const id of ids) {
			for (const file of [
				stillPng,
				{ kind: "html" } as const,
				{
					kind: "image",
					format: "gif",
					animation: "animated",
					frames: 4,
				} as const,
			]) {
				expectEvidence(run(id, url, ok(file)));
			}
			expectEvidence(run(id, url, failed({ reason: "not-found" })));
			expectEvidence(
				run(id, url, read({ kind: "loaded", width: 50, height: 50 }), browser),
			);
		}
	});
});

describe("SHOT-IMAGE-TYPE", () => {
	const type = (screenshot: Facts["screenshot"], address = url, more = {}) =>
		run("SHOT-IMAGE-TYPE", address, screenshot, more);

	it.each([
		["png", stillPng],
		["jpeg", { ...stillPng, format: "jpeg" } as ImageFile],
		["gif", { ...stillPng, format: "gif" } as ImageFile],
		["webp", { ...stillPng, format: "webp" } as ImageFile],
		["avif", { ...stillPng, format: "avif" } as ImageFile],
		["bmp", { ...stillPng, format: "bmp" } as ImageFile],
	])("a %s file is met", (format, file) => {
		const outcome = type(ok(file));
		expect(outcome.kind).toBe("met");
		expect(outcome).toMatchObject({
			summary: expect.stringContaining(format.toUpperCase()),
		});
	});

	it.each([
		["a web page", { kind: "html" } as ImageFile, "web page"],
		["a video", { kind: "video" } as ImageFile, "video"],
		["a PDF", { kind: "pdf" } as ImageFile, "PDF"],
		[
			"a file that is nothing known",
			{ kind: "unknown" } as ImageFile,
			"not a PNG",
		],
	])("%s is not met", (_name, file, words) => {
		const outcome = type(ok(file));
		expect(outcome.kind).toBe("notMet");
		expect(outcome).toMatchObject({ summary: expect.stringContaining(words) });
	});

	it("is borderline for an SVG, an image browsers cannot show, and a wrong content type", () => {
		expect(type(ok({ ...stillPng, format: "svg" }))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("SVG"),
		});
		expect(type(ok({ ...stillPng, format: "tiff" }))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("TIFF"),
		});
		expect(type(ok(stillPng, { contentType: "text/plain" }))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("text/plain"),
		});
		expect(type(ok(stillPng, { contentType: "IMAGE/PNG" })).kind).toBe("met");
	});

	it("is not met for a viewer page, whatever it loads, and says how to get the image", () => {
		const outcome = type(
			ok({ kind: "html" }),
			"https://github.com/o/r/blob/main/docs/shot.png",
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Raw or Download"),
		});
		// It says so even when the page could not be loaded at all.
		expect(
			type(failed({ reason: "timeout" }), "https://imgur.com/aBcDeF1").kind,
		).toBe("notMet");
	});

	it.each([
		"https://example.com/demo.mp4",
		"https://example.com/demo.MOV",
		"https://example.com/paper.pdf",
	])("is not met for the link %s, by its name alone", (address) => {
		const outcome = type(failed({ reason: "not-found" }), address);
		expect(outcome.kind).toBe("notMet");
		expect(outcome).toMatchObject({
			summary: expect.stringContaining("not an image file"),
		});
	});

	it("steps aside when the image did not load (SHOT-LOADS says so)", () => {
		for (const why of [
			{ reason: "not-found" },
			{ reason: "forbidden" },
			{ reason: "timeout" },
			{ reason: "network", detail: "ENOTFOUND" },
		] as Why[]) {
			expect(type(failed(why))).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("SHOT-LOADS"),
			});
		}
	});

	it("steps aside for a link that is not a web link", () => {
		for (const text of notWebLinks) {
			expect(
				run(
					"SHOT-IMAGE-TYPE",
					text,
					failed({ reason: "invalid-link", detail: "x" }),
				).kind,
			).toBe("notApplicable");
		}
	});

	it("needs a person when the facts could not be read here", () => {
		expect(type(failed({ reason: "rate-limited" }))).toMatchObject({
			kind: "unavailable",
			why: { reason: "rate-limited" },
		});
		expect(type(failed({ reason: "too-large" })).kind).toBe("unavailable");
		// A browser cannot tell a dead host from being offline.
		expect(type(failed({ reason: "timeout" }), url, browser).kind).toBe(
			"unavailable",
		);
	});

	it("judges what the browser showed by its address and the fact that it showed", () => {
		const shown = read<ScreenshotFacts>({
			kind: "loaded",
			width: 600,
			height: 400,
		});
		expect(type(shown, url, browser)).toMatchObject({ kind: "met" });
		expect(type(shown, "https://example.com/a.svg", browser).kind).toBe(
			"borderline",
		);
	});
});

describe("SHOT-STATIC", () => {
	const still = (screenshot: Facts["screenshot"], address = url, more = {}) =>
		run("SHOT-STATIC", address, screenshot, more);

	it("is met for a still PNG, JPEG, WebP, AVIF and BMP", () => {
		for (const format of ["png", "jpeg", "webp", "avif", "bmp"]) {
			expect(still(ok({ ...stillPng, format })).kind, format).toBe("met");
		}
	});

	it("is not met for an animated GIF, APNG, WebP and AVIF, counting frames when known", () => {
		const gif: ImageFile = {
			...stillPng,
			format: "gif",
			animation: "animated",
			frames: 12,
		};
		expect(still(ok(gif))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("12 frames"),
		});
		for (const format of ["png", "webp", "avif", "svg"]) {
			const file: ImageFile = { kind: "image", format, animation: "animated" };
			const outcome = still(ok(file));
			expect(outcome.kind, format).toBe("notMet");
			expect(outcome).toMatchObject({
				summary: expect.not.stringContaining("frames"),
			});
		}
	});

	it("is borderline for a GIF with one frame, which the guidelines name as their example", () => {
		const gif: ImageFile = { ...stillPng, format: "gif", frames: 1 };
		expect(still(ok(gif))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("one frame"),
		});
	});

	it("is borderline when the file could not be read to the end", () => {
		const cut: ImageFile = {
			kind: "image",
			format: "gif",
			animation: "unknown",
		};
		expect(still(ok(cut))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("could not be read to the end"),
		});
	});

	it("says an SVG with no animation holds none", () => {
		expect(still(ok({ ...stillPng, format: "svg" }))).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("SVG"),
		});
	});

	it("steps aside for a file that is not an image, and for an image that did not load", () => {
		expect(still(ok({ kind: "html" })).kind).toBe("notApplicable");
		expect(still(failed({ reason: "not-found" })).kind).toBe("notApplicable");
	});

	describe("in a browser, which cannot read the bytes of most hosts", () => {
		const shown = read<ScreenshotFacts>({
			kind: "loaded",
			width: 600,
			height: 400,
		});

		it("is not met for a .gif, because it cannot be read to count frames", () => {
			expect(still(shown, "https://example.com/a.GIF", browser)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("one frame"),
			});
		});

		it("needs a person for any other file", () => {
			for (const address of [
				"https://example.com/a.png",
				"https://example.com/a.webp",
				"https://example.com/a",
			]) {
				expect(still(shown, address, browser), address).toMatchObject({
					kind: "unavailable",
					why: { reason: "browser-cors" },
				});
			}
		});

		it("still reads the bytes of a host that allows it", () => {
			expect(still(ok(stillPng), url, browser).kind).toBe("met");
		});
	});
});

describe("SHOT-LOADS", () => {
	const loads = (screenshot: Facts["screenshot"], address = url, more = {}) =>
		run("SHOT-LOADS", address, screenshot, more);

	it("is met for an image that loaded with status 200, and says the status", () => {
		const outcome = loads(ok(stillPng));
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("200"),
		});
		if (outcome.kind === "met") {
			expect(outcome.evidence.map((e) => e.label)).toContain("Status");
		}
	});

	it("is met for an SVG with no size of its own", () => {
		expect(
			loads(ok({ kind: "image", format: "svg", animation: "still" })).kind,
		).toBe("met");
	});

	it.each([
		["Google Drive", "https://drive.google.com/uc?id=abc123"],
		["Dropbox", "https://www.dropbox.com/s/abc123/shot.png?raw=1"],
		["OneDrive", "https://1drv.ms/i/s!abc123"],
		["Notion", "https://www.notion.so/image/abc123"],
	])(
		"warns when a browser showed a %s link, which can load for its owner only",
		(label, address) => {
			const outcome = loads(
				read<ScreenshotFacts>({ kind: "loaded", width: 10, height: 10 }),
				address,
				browser,
			);
			expect(outcome).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining(
					`a ${label} link can load for you only`,
				),
			});
			expect(outcome).toMatchObject({
				summary: expect.stringContaining("private window"),
			});
		},
	);

	it("is met for a Drive image the command line read: it sends no sign-in", () => {
		expect(
			loads(ok(stillPng), "https://drive.google.com/uc?id=abc123").kind,
		).toBe("met");
	});

	it("is met for an image a browser showed", () => {
		expect(
			loads(
				read<ScreenshotFacts>({ kind: "loaded", width: 10, height: 10 }),
				url,
				browser,
			),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("browser"),
		});
	});

	it("is not met for a missing image, a refusal and an address nobody can reach", () => {
		expect(loads(failed({ reason: "not-found" }))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no image at that address"),
		});
		expect(loads(failed({ reason: "forbidden" }))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("sign-in or special access"),
		});
		expect(
			loads(failed({ reason: "network", detail: "ENOTFOUND" })),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("ENOTFOUND"),
		});
		expect(loads(failed({ reason: "timeout" })).kind).toBe("notMet");
		expect(
			loads(
				failed({ reason: "invalid-link", detail: "a local address" }),
				"http://localhost/a.png",
			).kind,
		).toBe("notMet");
	});

	it("needs a person, not a failure, when a browser cannot tell why it did not load", () => {
		for (const why of [
			{ reason: "timeout" },
			{ reason: "network", detail: "x" },
		] as Why[]) {
			expect(loads(failed(why), url, browser).kind).toBe("unavailable");
		}
	});

	it("needs a person when the host's request limit or size stopped the read", () => {
		for (const why of [
			{ reason: "rate-limited" },
			{ reason: "too-large" },
			{ reason: "browser-mixed-content" },
		] as Why[]) {
			expect(loads(failed(why)).kind, why.reason).toBe("unavailable");
		}
	});

	it.each([
		[{ kind: "html" } as ImageFile, "not an image"],
		[{ kind: "video" } as ImageFile, "not an image"],
		[{ kind: "unknown" } as ImageFile, "not an image"],
	])("is not met when the link opens but gives %j", (file, words) => {
		expect(loads(ok(file))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(words),
		});
	});

	it("is not met for a file that starts like an image but cannot be read as one", () => {
		const cut: ImageFile = { kind: "image", format: "png", animation: "still" };
		expect(loads(ok(cut))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("PNG"),
		});
	});

	it("says a sign-in redirect asks for a sign-in", () => {
		const outcome = loads(
			ok(
				{ kind: "html" },
				{ url: "https://accounts.google.com/v3/signin/identifier" },
			),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("sign-in"),
		});
	});

	it("is not met for a Slack file without asking anyone", () => {
		expect(
			loads(
				failed({ reason: "forbidden" }),
				"https://files.slack.com/files-pri/T1-F2/shot.png",
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Slack file"),
		});
	});

	it("reports a link that is no web address, and what it was", () => {
		expect(
			loads(
				failed({ reason: "invalid-link", detail: "x" }),
				"blob:https://example.com/4e1f",
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("blob:"),
		});
		expect(
			loads(
				failed({ reason: "invalid-link", detail: "x" }),
				"data:image/png;base64,AAAA",
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("data:"),
		});
		expect(
			loads(
				failed({ reason: "invalid-link", detail: "x" }),
				"file:///C:/shot.png",
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("file:"),
		});
		expect(
			loads(
				failed({ reason: "invalid-link", detail: "x" }),
				"example.com/a.png",
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("https://example.com/a.png"),
		});
		expect(
			loads(failed({ reason: "invalid-link", detail: "x" }), "my screenshot"),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("not a web address"),
		});
	});
});

describe("SHOT-SIZE", () => {
	const size = (width: number, height: number) =>
		run("SHOT-SIZE", url, ok({ ...stillPng, width, height }));

	it.each([
		[1280, 720],
		[200, 200],
		[800, 200],
		[200, 800],
		[4000, 3000],
	])("is met for %i by %i", (width, height) => {
		expect(size(width, height)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(`${width} × ${height}`),
		});
	});

	it.each([
		[199, 800, "shorter side is 199"],
		[100, 100, "shorter side is 100"],
		[1000, 249, "more than 4 times"],
		[250, 1500, "more than 4 times"],
		[50, 400, "shorter side is 50 pixels, under 200, and the longer side"],
	])("is borderline for %i by %i", (width, height, words) => {
		expect(size(width, height)).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining(words),
		});
	});

	it("reads the size a browser measured", () => {
		expect(
			run(
				"SHOT-SIZE",
				url,
				read<ScreenshotFacts>({ kind: "loaded", width: 90, height: 600 }),
				browser,
			),
		).toMatchObject({ kind: "borderline" });
		expect(
			run(
				"SHOT-SIZE",
				url,
				read<ScreenshotFacts>({ kind: "loaded", width: 900, height: 600 }),
				browser,
			).kind,
		).toBe("met");
	});

	it("is met for an SVG, which scales, and steps aside when nothing could be measured", () => {
		expect(
			run(
				"SHOT-SIZE",
				url,
				ok({ kind: "image", format: "svg", animation: "still" }),
			).kind,
		).toBe("met");
		expect(
			run(
				"SHOT-SIZE",
				url,
				ok({ kind: "image", format: "png", animation: "still" }),
			).kind,
		).toBe("notApplicable");
		expect(run("SHOT-SIZE", url, ok({ kind: "html" })).kind).toBe(
			"notApplicable",
		);
		expect(run("SHOT-SIZE", url, failed({ reason: "not-found" })).kind).toBe(
			"notApplicable",
		);
	});
});

describe("SHOT-STABLE", () => {
	const stable = (address: string | undefined) => run("SHOT-STABLE", address);

	it.each([
		[
			"https://raw.githubusercontent.com/o/r/main/docs/shot.png",
			"own repository",
		],
		["https://github.com/o/r/raw/main/docs/shot.png", "own repository"],
		["https://o.github.io/r/shot.png", "own repository"],
	])(
		"is met for %s, a file of the project's own repository",
		(address, words) => {
			expect(stable(address)).toMatchObject({
				kind: "met",
				summary: expect.stringContaining(words),
			});
		},
	);

	it("is met for a host nothing says expires", () => {
		expect(stable("https://i.imgur.com/aBcDeF1.png")).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("i.imgur.com"),
		});
	});

	it("does not count another repository as the project's own, but does not call it expiring either", () => {
		expect(
			stable("https://raw.githubusercontent.com/other/repo/main/a.png"),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("Nothing in the link suggests"),
		});
	});

	it.each([
		[
			"https://cdn.discordapp.com/attachments/1/2/shot.png?ex=65&is=64&hm=abc",
			"Discord file",
		],
		["https://media.discordapp.net/attachments/1/2/shot.png", "Discord file"],
		["https://files.slack.com/files-pri/T1-F2/shot.png", "Slack file"],
		[
			"https://b.s3.amazonaws.com/shot.png?X-Amz-Expires=300&X-Amz-Signature=ab",
			"signed link",
		],
		// The shape GitHub's rendered pages give a picture attached to a README or an issue (made up
		// here: the token is not a real one); it lives five minutes.
		[
			"https://private-user-images.githubusercontent.com/1299/393947124-fe853809-ba8b-400b-83ab-a9a0da25be8a.png?jwt=aaa.bbb.ccc",
			"temporary GitHub image",
		],
	])("is not met for %s", (address, words) => {
		expect(stable(address)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(words),
		});
	});

	it.each([
		["blob:https://example.com/4e1f", "blob:"],
		["data:image/png;base64,AAAA", "data:"],
		["file:///C:/shot.png", "file:"],
	])("is not met for the local link %s", (address, words) => {
		expect(stable(address)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(words),
		});
	});

	it("steps aside for text that is no web link (SHOT-LOADS says so)", () => {
		for (const text of ["not a link", "example.com/a.png"]) {
			expect(stable(text)).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("SHOT-LOADS"),
			});
		}
	});

	it("needs no fact, so it answers even when the image was never loaded", () => {
		expect(run("SHOT-STABLE", url, failed({ reason: "timeout" })).kind).toBe(
			"met",
		);
	});
});
