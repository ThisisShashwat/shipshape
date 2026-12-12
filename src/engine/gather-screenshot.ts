import { isNonPublicHost } from "../analyse/host.ts";
import { inspectImage } from "../analyse/image.ts";
import { readShotLink, signedInHostOf } from "../analyse/screenshot-link.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { ScreenshotFacts } from "../model/image.ts";
import type { Submission } from "../model/submission.ts";
import { at, type Reader, readElsewhere } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

const problemText = {
	empty: "no screenshot link was given",
	"missing-scheme": "the screenshot link has no https:// in front of it",
	"unsupported-scheme": "the screenshot link is not an http or https link",
	"not-a-url": "the screenshot link is not a web address",
} as const;

const localText = {
	blob: "a blob: link only works in the browser that made it",
	data: "a data: link holds the image inside the text of the link, not at an address",
	file: "a file: link only works on the computer that holds the file",
} as const;

const notPublic =
	"the screenshot link is a local or private address, which only works on one computer";

/**
 * The address to load for the screenshot, or why none is asked for. Nothing is requested for text
 * that is no web address, an address only one computer can reach, or a host that shows files only to
 * people signed in to it: the answer is already known, and asking would test the reader's own network.
 */
function target(text: string): { url: string } | { why: Why } {
	const link = readShotLink(text);
	if (link.kind === "empty") {
		return { why: { reason: "invalid-link", detail: problemText.empty } };
	}
	if (link.kind === "local") {
		return { why: { reason: "invalid-link", detail: localText[link.scheme] } };
	}
	if (link.kind === "invalid") {
		return {
			why: { reason: "invalid-link", detail: problemText[link.problem] },
		};
	}
	if (isNonPublicHost(link.web.host)) {
		return { why: { reason: "invalid-link", detail: notPublic } };
	}
	if (signedInHostOf(link.web) !== undefined) {
		return { why: { reason: "forbidden" } };
	}
	return { url: link.web.url.href };
}

/**
 * Load the screenshot and say what it is. The bytes are looked into here (the format, the size,
 * whether it moves) and dropped: a report holds what was found, not the picture. A browser that
 * displayed the image but would not give out its bytes gives its size alone.
 */
export function readScreenshot(
	reader: Reader,
	submission: Submission,
): Promise<Fact<ScreenshotFacts>> {
	const text = submission.screenshotUrl ?? "";
	const here = at("Screenshot", text);
	const found = target(text);
	if ("why" in found) {
		return Promise.resolve(unavailable(found.why, here, reader.now));
	}
	return readElsewhere(reader, async (): Promise<Fact<ScreenshotFacts>> => {
		const image = await reader.transport.loadImage(found.url);
		const source = { ...here, readAt: reader.now().toISOString() };
		if (image.kind === "failed") {
			return { ok: false, why: image.why, source };
		}
		if (image.kind === "loaded") {
			const { width, height } = image;
			return { ok: true, value: { kind: "loaded", width, height }, source };
		}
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
