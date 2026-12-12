// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { ImageFile, ScreenshotFacts } from "../model/image.ts";
import type { Outcome } from "../model/outcome.ts";
import { screenshotQuestionChecks } from "./screenshot-represents.ts";
import {
	contextOf,
	failed,
	fullSubmission,
	read,
	readmeOf,
} from "./test-facts.ts";

const labels = ruleById.get("SHOT-REPRESENTS")?.question?.evidence ?? [];

const png: ImageFile = {
	kind: "image",
	format: "png",
	width: 1280,
	height: 720,
	animation: "still",
	frames: 1,
};

const bytes = (file: ImageFile): ScreenshotFacts => ({
	kind: "bytes",
	url: "https://o.github.io/r/shot.png",
	status: 200,
	contentType: "image/png",
	size: 84_000,
	file,
});

const url = "https://o.github.io/r/shot.png";

function run(
	screenshotUrl: string | undefined,
	more: Partial<Facts> = {},
	description = fullSubmission.description,
): Outcome {
	const check = screenshotQuestionChecks["SHOT-REPRESENTS"];
	if (!check) throw new Error("no check SHOT-REPRESENTS");
	return check(
		contextOf({
			submission: {
				...fullSubmission,
				...(screenshotUrl === undefined
					? { screenshotUrl: undefined }
					: { screenshotUrl }),
				...(description === undefined
					? { description: undefined }
					: { description }),
			},
			...more,
		}),
	);
}

function asked(outcome: Outcome) {
	expect(outcome.kind, JSON.stringify(outcome)).toBe("needsPerson");
	if (outcome.kind !== "needsPerson") throw new Error("expected a question");
	expect(outcome.evidence.map((item) => item.label)).toEqual(labels);
	return outcome;
}

const value = (outcome: Outcome, label: string) =>
	outcome.kind === "needsPerson"
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

describe("SHOT-REPRESENTS", () => {
	it("has the three evidence labels of the catalogue question", () => {
		expect(labels).toEqual(["The image", "The title", "The description"]);
	});

	it("asks the question with the image, the title and the description", () => {
		const outcome = asked(
			run(url, {
				screenshot: read(bytes(png)),
				readme: readmeOf("# Todo Board\n\nA small board for to-dos.\n"),
			}),
		);
		expect(value(outcome, "The image")).toBe(
			`${url} (a PNG image, 1280 × 720 pixels)`,
		);
		expect(value(outcome, "The title")).toBe("Todo Board");
		expect(value(outcome, "The description")).toBe(
			"A small tool that does one useful thing.",
		);
		// The image is a link the reviewer can open.
		expect(outcome.evidence[0]?.url).toBe(url);
		expect(outcome.summary).toContain("logo, banner or stock image");
	});

	it("falls back to the repository name for the title, and says when there is no description", () => {
		const outcome = asked(
			run(
				url,
				{
					screenshot: read(bytes(png)),
					readme: failed({ reason: "not-found" }),
				},
				"",
			),
		);
		expect(value(outcome, "The title")).toBe("r");
		expect(value(outcome, "The description")).toBe("none given");
	});

	it("falls back to the repository name for a README with no heading", () => {
		const outcome = asked(
			run(url, {
				screenshot: read(bytes(png)),
				readme: readmeOf("Just some words.\n"),
			}),
		);
		expect(value(outcome, "The title")).toBe("r");
	});

	it("shows what a browser showed", () => {
		const outcome = asked(
			run(url, {
				screenshot: read({ kind: "loaded", width: 600, height: 300 }),
			}),
		);
		expect(value(outcome, "The image")).toContain(
			"an image the browser showed, 600 × 300 pixels",
		);
	});

	it("still asks when the image could not be loaded here, and says why, so a person can open the link", () => {
		for (const why of [
			{ reason: "rate-limited" },
			{ reason: "too-large" },
			{ reason: "browser-mixed-content" },
		] as Why[]) {
			const outcome = asked(run(url, { screenshot: failed(why) }));
			expect(value(outcome, "The image")).toContain("could not be loaded here");
		}
		// A browser cannot tell a dead host from being offline.
		asked(
			run(url, {
				screenshot: failed({ reason: "timeout" }),
				environment: { transport: "browser", hasToken: false },
			}),
		);
	});

	it("still asks when the screenshot was never loaded, with the link to open", () => {
		const outcome = asked(run(url, { screenshot: undefined }));
		expect(value(outcome, "The image")).toBe(`${url} (not loaded)`);
	});

	it("steps aside when there is no image to look at, naming the rule that says why", () => {
		for (const why of [
			{ reason: "not-found" },
			{ reason: "forbidden" },
			{ reason: "timeout" },
		] as Why[]) {
			expect(run(url, { screenshot: failed(why) })).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("SHOT-LOADS"),
			});
		}
		for (const file of [
			{ kind: "html" },
			{ kind: "video" },
			{ kind: "pdf" },
			{ kind: "unknown" },
		] as ImageFile[]) {
			expect(run(url, { screenshot: read(bytes(file)) })).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("SHOT-IMAGE-TYPE"),
			});
		}
	});

	it("steps aside when no screenshot link was given, or it is not a web link", () => {
		expect(run(undefined)).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("FIELD-SHOT"),
		});
		for (const text of ["blob:https://example.com/4e1f", "not a link"]) {
			expect(run(text)).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("SHOT-LOADS"),
			});
		}
	});
});
