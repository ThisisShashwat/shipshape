import { isNonPublicHost } from "../analyse/host.ts";
import { readShotLink, signedInHostOf } from "../analyse/screenshot-link.ts";
import type { ImageOptions } from "../fetch/transport.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { ScreenshotFacts } from "../model/image.ts";
import type { Submission } from "../model/submission.ts";
import { at, type Reader, readElsewhere } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

/** What the link is called in a reason: the screenshot link, or the link of a picture of the README. */
type LinkName = "screenshot link" | "picture link";

const problemText = (name: LinkName) =>
	({
		empty: `no ${name} was given`,
		"missing-scheme": `the ${name} has no https:// in front of it`,
		"unsupported-scheme": `the ${name} is not an http or https link`,
		"not-a-url": `the ${name} is not a web address`,
	}) as const;

const localText = {
	blob: "a blob: link only works in the browser that made it",
	data: "a data: link holds the image inside the text of the link, not at an address",
	file: "a file: link only works on the computer that holds the file",
} as const;

const notPublic = (name: LinkName) =>
	`the ${name} is a local or private address, which only works on one computer`;

/**
 * The address to load for a picture, or why none is asked for. Nothing is requested for text that is
 * no web address, an address only one computer can reach, or a host that shows files only to people
 * signed in to it: the answer is already known, and asking would test the reader's own network.
 */
function target(text: string, name: LinkName): { url: string } | { why: Why } {
	const link = readShotLink(text);
	if (link.kind === "empty") {
		return { why: { reason: "invalid-link", detail: problemText(name).empty } };
	}
	if (link.kind === "local") {
		return { why: { reason: "invalid-link", detail: localText[link.scheme] } };
	}
	if (link.kind === "invalid") {
		return {
			why: { reason: "invalid-link", detail: problemText(name)[link.problem] },
		};
	}
	if (isNonPublicHost(link.web.host)) {
		return { why: { reason: "invalid-link", detail: notPublic(name) } };
	}
	if (signedInHostOf(link.web) !== undefined) {
		return { why: { reason: "forbidden" } };
	}
	return { url: link.web.url.href };
}

/**
 * Load a picture and say what it is. The bytes are looked into here (the format, the size, whether it
 * moves) and dropped: a report holds what was found, not the picture. A browser that displayed the
 * image but would not give out its bytes gives its size alone.
 */
export function loadPicture(
	reader: Reader,
	text: string,
	label: string,
	name: LinkName,
	options?: ImageOptions,
): Promise<Fact<ScreenshotFacts>> {
	const here = at(label, text);
	const found = target(text, name);
	if ("why" in found) {
		return Promise.resolve(unavailable(found.why, here, reader.now));
	}
	return readElsewhere(reader, async (): Promise<Fact<ScreenshotFacts>> => {
		const image = await reader.transport.loadImage(found.url, options);
		const source = { ...here, readAt: reader.now().toISOString() };
		if (image.kind === "failed") {
			return { ok: false, why: image.why, source };
		}
		if (image.kind === "loaded") {
			const { width, height } = image;
			return { ok: true, value: { kind: "loaded", width, height }, source };
		}
		// Only a transport that gives out bytes (the command line, recorded fixtures) gets here, so the
		// image reader and its format readers are fetched then: the browser's gives a size alone.
		const { inspectImage } = await import("../analyse/image.ts");
		const value: ScreenshotFacts = {
			kind: "bytes",
			url: image.url,
			status: image.status,
			size: image.bytes.length,
			file: inspectImage(image.bytes),
			...(image.contentType === undefined
				? {}
				: { contentType: image.contentType }),
		};
		return { ok: true, value, source };
	});
}

/** Load the screenshot link of the submission. */
export function readScreenshot(
	reader: Reader,
	submission: Submission,
): Promise<Fact<ScreenshotFacts>> {
	return loadPicture(
		reader,
		submission.screenshotUrl ?? "",
		"Screenshot",
		"screenshot link",
	);
}
