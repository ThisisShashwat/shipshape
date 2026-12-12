import { readShotLink } from "../analyse/screenshot-link.ts";
import type { WebUrl } from "../analyse/url.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { ImageFile, ScreenshotFacts } from "../model/image.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import { sizeText } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const label = "The screenshot";

/** The screenshot link as a web link, or the outcome of a rule that has no link to judge. */
export type ShotTarget = { web: WebUrl } | { stop: Outcome };

/**
 * What a rule says when there is no web link to judge. FIELD-SHOT reports a missing link and
 * SHOT-LOADS one that is not a web link, each once, so the other rules step aside.
 */
export function shotTarget(facts: Facts): ShotTarget {
	const link = readShotLink(facts.submission.screenshotUrl ?? "");
	if (link.kind === "web") return { web: link.web };
	return {
		stop: {
			kind: "notApplicable",
			summary:
				link.kind === "empty"
					? "No screenshot link was given (FIELD-SHOT says so)."
					: "The screenshot link is not a web link (SHOT-LOADS says so).",
		},
	};
}

/**
 * Did the image fail to load for a reason that is its own fault: no such file, a refusal, an address
 * nobody can reach. A browser cannot tell a dead host from being offline, so there a failure to
 * connect is not counted: the rule asks a person instead.
 */
export function didNotLoad(why: Why, facts: Facts): boolean {
	switch (why.reason) {
		case "not-found":
		case "forbidden":
		case "invalid-link":
			return true;
		case "timeout":
		case "network":
			return facts.environment.transport === "node";
		default:
			return false;
	}
}

export type ShotRead =
	| { web: WebUrl; shot: ScreenshotFacts }
	| { stop: Outcome };

/**
 * The screenshot as a rule that judges the file reads it, or the outcome that ends the rule early:
 * no link, an image that did not load (SHOT-LOADS reports that, so one broken link is one change in the
 * review comment), or one that could not be read here.
 */
export function readShot(facts: Facts): ShotRead {
	const target = shotTarget(facts);
	if ("stop" in target) return target;
	const fact = gathered(facts.screenshot, label);
	if (fact.ok) return { web: target.web, shot: fact.value };
	if (didNotLoad(fact.why, facts)) {
		return {
			stop: {
				kind: "notApplicable",
				summary: "The screenshot did not load (SHOT-LOADS says so).",
			},
		};
	}
	return { stop: unreadable(label, fact) };
}

/** The fact itself, for the rule that reports a failure to load. */
export function screenshotFact(facts: Facts): Fact<ScreenshotFacts> {
	return gathered(facts.screenshot, label);
}

const formatNames: Record<string, string> = {
	png: "PNG",
	jpeg: "JPEG",
	gif: "GIF",
	webp: "WebP",
	avif: "AVIF",
	bmp: "BMP",
	svg: "SVG",
	tiff: "TIFF",
	heic: "HEIC",
	heif: "HEIF",
	ico: "ICO",
};

const formatName = (format: string) => formatNames[format] ?? format;

export const pixels = (width: number, height: number) =>
	`${width} × ${height} pixels`;

function describeImage(file: Extract<ImageFile, { kind: "image" }>): string {
	const size =
		file.width !== undefined && file.height !== undefined
			? `, ${pixels(file.width, file.height)}`
			: "";
	const motion =
		file.animation === "animated"
			? file.frames !== undefined && file.frames > 1
				? `, animated (${file.frames} frames)`
				: ", animated"
			: file.animation === "unknown"
				? ", could not be read to the end"
				: "";
	return `a ${formatName(file.format)} image${size}${motion}`;
}

/** What the file is, in a phrase a person can check against the link. */
export function describeShot(shot: ScreenshotFacts): string {
	if (shot.kind === "loaded") {
		return `an image the browser showed, ${pixels(shot.width, shot.height)}`;
	}
	switch (shot.file.kind) {
		case "image":
			return describeImage(shot.file);
		case "html":
			return "a web page, not an image";
		case "video":
			return "a video, not an image";
		case "pdf":
			return "a PDF, not an image";
		case "unknown":
			return "a file that is not an image";
	}
}

/** The evidence of a rule that read the file: the link to open, what the file is, how the host labelled it. */
export function shotEvidence(web: WebUrl, shot: ScreenshotFacts): Evidence[] {
	const href = web.url.href;
	const evidence: Evidence[] = [
		{ label: "Screenshot link", value: href, url: href },
		{ label: "What the file is", value: describeShot(shot) },
	];
	if (shot.kind === "bytes") {
		evidence.push(
			{ label: "Content type", value: shot.contentType ?? "none sent" },
			{ label: "File size", value: sizeText(shot.size) },
		);
	}
	return evidence;
}

/** The evidence of a rule that judges the link and not the file. */
export function linkEvidence(web: WebUrl): Evidence[] {
	return [{ label: "Screenshot link", value: web.url.href, url: web.url.href }];
}
