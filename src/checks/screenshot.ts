import { findHostEntry } from "../analyse/host.ts";
import {
	expiryOf,
	extensionOf,
	inOwnRepository,
	notAnImageByName,
	readShotLink,
	signedInHostOf,
	viewerPageOf,
} from "../analyse/screenshot-link.ts";
import { signInSign } from "../analyse/sign-in.ts";
import { decodedPath } from "../analyse/url.ts";
import { shareLinkHosts } from "../catalogue/hosts.ts";
import { plainImageFormats } from "../catalogue/screenshot-links.ts";
import { screenshotSize } from "../catalogue/thresholds.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Why } from "../model/fact.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import {
	didNotLoad,
	linkEvidence,
	pixels,
	readShot,
	screenshotFact,
	shotEvidence,
	shotTarget,
} from "./screenshot-read.ts";
import { excerpt } from "./text.ts";
import { unreadable } from "./unreadable.ts";

const upper = (format: string) => format.toUpperCase();

// SHOT-IMAGE-TYPE

const shotImageType: Check = ({ facts }) => {
	const target = shotTarget(facts);
	if ("stop" in target) return target.stop;
	const { web } = target;
	const viewer = viewerPageOf(web);
	if (viewer !== undefined) {
		return {
			kind: "notMet",
			summary: `The link is ${viewer.label}, a page that shows the image, not the image file: ${viewer.how}.`,
			evidence: linkEvidence(web),
		};
	}
	const named = notAnImageByName(web);
	if (named !== undefined) {
		return {
			kind: "notMet",
			summary: `The link ends in .${named}, which is not an image file: use a PNG or JPEG, and put a video in the README instead.`,
			evidence: linkEvidence(web),
		};
	}
	const read = readShot(facts);
	if ("stop" in read) return read.stop;
	const { shot } = read;
	const evidence = shotEvidence(web, shot);
	if (shot.kind === "loaded") {
		return extensionOf(web) === "svg"
			? svgOutcome(evidence)
			: {
					kind: "met",
					summary: "The browser showed the link as an image.",
					evidence,
				};
	}
	const { file } = shot;
	switch (file.kind) {
		case "html":
			return {
				kind: "notMet",
				summary:
					"The link gives a web page, not an image file: link to the image itself, not to a page that shows it.",
				evidence,
			};
		case "video":
		case "pdf":
			return {
				kind: "notMet",
				summary: `The link gives ${file.kind === "pdf" ? "a PDF" : "a video"}, not an image: the screenshot has to be a still picture.`,
				evidence,
			};
		case "unknown":
			return {
				kind: "notMet",
				summary:
					"The file is not a PNG, JPEG, GIF, WebP, AVIF or BMP image: link to the image file itself.",
				evidence,
			};
		case "image":
			return imageTypeOfFile(file.format, shot.contentType, evidence);
	}
};

function svgOutcome(evidence: Evidence[]): Outcome {
	return {
		kind: "borderline",
		summary:
			"An SVG can hold animation and scripts, so it is not always a still picture: a PNG or JPEG avoids the question.",
		evidence,
	};
}

function imageTypeOfFile(
	format: string,
	contentType: string | undefined,
	evidence: Evidence[],
): Outcome {
	if (format === "svg") return svgOutcome(evidence);
	if (!plainImageFormats.includes(format)) {
		return {
			kind: "borderline",
			summary: `The file is a ${upper(format)} image, which many browsers cannot show: export it as a PNG or JPEG.`,
			evidence,
		};
	}
	if (contentType !== undefined && !/^image\//i.test(contentType)) {
		return {
			kind: "borderline",
			summary: `The file is a ${upper(format)} image, but the host labels it ${contentType}, so some viewers will not show it as one.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The link gives a ${upper(format)} image file.`,
		evidence,
	};
}

// SHOT-STATIC

const shotStatic: Check = ({ facts }) => {
	const read = readShot(facts);
	if ("stop" in read) return read.stop;
	const { web, shot } = read;
	const evidence = shotEvidence(web, shot);
	if (shot.kind === "loaded") {
		if (extensionOf(web) === "gif") {
			return {
				kind: "notMet",
				summary:
					"Could not read the file to see whether it has one frame, and a GIF is the usual animated screenshot: use a PNG or JPEG.",
				evidence,
			};
		}
		return {
			kind: "unavailable",
			why: { reason: "browser-cors" },
			summary:
				"This browser showed the image but would not let shipshape read it, so whether it moves is not known: open the link and look, or run the command line tool.",
			evidence,
		};
	}
	const { file } = shot;
	if (file.kind !== "image") {
		return {
			kind: "notApplicable",
			summary: "The file is not an image (SHOT-IMAGE-TYPE says so).",
		};
	}
	if (file.animation === "animated") {
		const frames =
			file.frames !== undefined && file.frames > 1
				? ` (${file.frames} frames)`
				: "";
		return {
			kind: "notMet",
			summary: `The ${upper(file.format)} image is animated${frames}: use a still picture (PNG or JPEG).`,
			evidence,
		};
	}
	if (file.animation === "unknown") {
		return {
			kind: "borderline",
			summary: `The ${upper(file.format)} file could not be read to the end, so whether it moves is not known.`,
			evidence,
		};
	}
	if (file.format === "gif") {
		return {
			kind: "borderline",
			summary:
				"The GIF has one frame, so it does not move, but a GIF is the guidelines' example of an animated screenshot: a PNG or JPEG avoids the question.",
			evidence,
		};
	}
	return {
		kind: "met",
		summary:
			file.format === "svg"
				? "The SVG holds no animation elements."
				: "The image is a still picture.",
		evidence,
	};
};

// SHOT-LOADS

const localText = {
	blob: "a blob: link, which only works in the browser that made it",
	data: "a data: link, which holds the image inside the text of the link",
	file: "a file: link, which only works on the computer that holds the file",
} as const;

/** What a screenshot link that is not a web link says, as a failure to load. */
function notWebLink(text: string): Outcome | undefined {
	const link = readShotLink(text);
	if (link.kind === "empty") {
		return {
			kind: "notApplicable",
			summary: "No screenshot link was given (FIELD-SHOT says so).",
		};
	}
	if (link.kind === "local") {
		return {
			kind: "notMet",
			summary: `The screenshot link is ${localText[link.scheme]}: nobody else can open it.`,
			evidence: [{ label: "Screenshot link", value: excerpt(text) }],
		};
	}
	if (link.kind === "invalid") {
		const fix =
			link.suggestion === undefined
				? "it has to be a web address starting with https://"
				: `did you mean ${link.suggestion}?`;
		return {
			kind: "notMet",
			summary: `The screenshot link is not a web address: ${fix}`,
			evidence: [{ label: "Screenshot link", value: excerpt(text) }],
		};
	}
	return undefined;
}

const shotLoads: Check = ({ facts }) => {
	const text = facts.submission.screenshotUrl ?? "";
	const notWeb = notWebLink(text);
	if (notWeb !== undefined) return notWeb;
	const target = shotTarget(facts);
	if ("stop" in target) return target.stop;
	const { web } = target;
	const signedIn = signedInHostOf(web);
	if (signedIn !== undefined) {
		return {
			kind: "notMet",
			summary: `A ${signedIn} link only opens for people signed in to that service, so a reviewer cannot see it: put the image in your repository.`,
			evidence: linkEvidence(web),
		};
	}
	const fact = screenshotFact(facts);
	if (!fact.ok) {
		return didNotLoad(fact.why, facts)
			? {
					kind: "notMet",
					summary: `The screenshot did not load: ${failureText(fact.why)}.`,
					evidence: [
						...linkEvidence(web),
						{ label: "Why it did not load", value: whyText(fact.why) },
					],
				}
			: unreadable("The screenshot", fact);
	}
	const shot = fact.value;
	const evidence = shotEvidence(web, shot);
	if (shot.kind === "loaded") {
		const shared = findHostEntry(
			{ host: web.host, path: decodedPath(web.url) },
			shareLinkHosts,
		);
		if (shared !== undefined) {
			return {
				kind: "borderline",
				summary: `The image loaded in this browser, but a ${shared.label} link can load for you only because you are signed in to ${shared.label}. Open the link in a private window: if the image does not show there, a reviewer cannot see it, and it needs to be in your repository.`,
				evidence,
			};
		}
		return {
			kind: "met",
			summary: "The image loaded in the browser.",
			evidence,
		};
	}
	const wall = signInSign(shot.url);
	if (shot.file.kind !== "image" && wall !== undefined) {
		return {
			kind: "notMet",
			summary: `The link sends visitors to ${wall}: it asks for a sign-in.`,
			evidence: [...evidence, { label: "Status", value: String(shot.status) }],
		};
	}
	if (shot.file.kind !== "image") {
		return {
			kind: "notMet",
			summary:
				"The link opens, but what it gives is not an image, so it does not load as one (SHOT-IMAGE-TYPE says what it is).",
			evidence: [...evidence, { label: "Status", value: String(shot.status) }],
		};
	}
	if (shot.file.width === undefined && shot.file.format !== "svg") {
		return {
			kind: "notMet",
			summary: `The file starts like a ${upper(shot.file.format)} image but could not be read as one: it may be cut short or damaged.`,
			evidence: [...evidence, { label: "Status", value: String(shot.status) }],
		};
	}
	return {
		kind: "met",
		summary: `The image loads (status ${shot.status}).`,
		evidence: [...evidence, { label: "Status", value: String(shot.status) }],
	};
};

/** The reason in a sentence that fits after "did not load:", for the reasons that are the link's own fault. */
function failureText(why: Why): string {
	switch (why.reason) {
		case "not-found":
			return "there is no image at that address";
		case "forbidden":
			return "the host refused the request, so the image needs a sign-in or special access that a reviewer would not have";
		default:
			return whyText(why);
	}
}

// SHOT-SIZE

const shotSize: Check = ({ facts }) => {
	const read = readShot(facts);
	if ("stop" in read) return read.stop;
	const { web, shot } = read;
	const evidence = shotEvidence(web, shot);
	const size =
		shot.kind === "loaded"
			? { width: shot.width, height: shot.height }
			: shot.file.kind === "image" &&
					shot.file.width !== undefined &&
					shot.file.height !== undefined
				? { width: shot.file.width, height: shot.file.height }
				: undefined;
	if (size === undefined) {
		return shot.kind === "bytes" &&
			shot.file.kind === "image" &&
			shot.file.format === "svg"
			? {
					kind: "met",
					summary:
						"An SVG scales to any size, so there is no pixel size to judge.",
					evidence,
				}
			: {
					kind: "notApplicable",
					summary:
						"The size could not be measured (SHOT-LOADS or SHOT-IMAGE-TYPE says why).",
				};
	}
	const shortSide = Math.min(size.width, size.height);
	const longSide = Math.max(size.width, size.height);
	const problems = [
		...(shortSide < screenshotSize.shortSide
			? [
					`the shorter side is ${shortSide} pixels, under ${screenshotSize.shortSide}`,
				]
			: []),
		...(shortSide > 0 && longSide / shortSide > screenshotSize.ratio
			? [
					`the longer side is more than ${screenshotSize.ratio} times the shorter (${pixels(size.width, size.height)})`,
				]
			: []),
	];
	if (problems.length > 0) {
		return {
			kind: "borderline",
			summary: `The image may be too small or too thin to see what the project looks like: ${problems.join(", and ")}.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The image is big enough to see (${pixels(size.width, size.height)}).`,
		evidence,
	};
};

// SHOT-STABLE

const stableText = {
	blob: "a blob: link only works in the browser that made it",
	data: "a data: link holds the whole image inside the text of the link instead of pointing at a file",
	file: "a file: link only works on the computer that holds the file",
} as const;

const shotStable: Check = ({ facts }) => {
	const text = facts.submission.screenshotUrl ?? "";
	const link = readShotLink(text);
	if (link.kind === "empty") {
		return {
			kind: "notApplicable",
			summary: "No screenshot link was given (FIELD-SHOT says so).",
		};
	}
	if (link.kind === "local") {
		return {
			kind: "notMet",
			summary: `The screenshot link will not last: ${stableText[link.scheme]}. Use an image in the repository or a permanent host.`,
			evidence: [{ label: "Screenshot link", value: excerpt(text) }],
		};
	}
	if (link.kind === "invalid") {
		return {
			kind: "notApplicable",
			summary: "The screenshot link is not a web link (SHOT-LOADS says so).",
		};
	}
	const { web } = link;
	const evidence = [...linkEvidence(web), { label: "Host", value: web.host }];
	if (facts.code.ok && inOwnRepository(web, facts.code.value)) {
		return {
			kind: "met",
			summary:
				"The image is a file of the project's own repository, which lasts as long as the repository.",
			evidence,
		};
	}
	const expires = expiryOf(web);
	if (expires !== undefined) {
		return {
			kind: "notMet",
			summary: `This is a ${expires} link: such links expire or only open for the person who made them. Use an image in the repository or a permanent host.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `Nothing in the link suggests it expires (it is on ${web.host}).`,
		evidence,
	};
};

export const screenshotChecks: Record<string, Check> = {
	"SHOT-IMAGE-TYPE": shotImageType,
	"SHOT-STATIC": shotStatic,
	"SHOT-LOADS": shotLoads,
	"SHOT-SIZE": shotSize,
	"SHOT-STABLE": shotStable,
};
