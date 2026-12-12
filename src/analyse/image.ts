import { imageSize } from "image-size";
import type { Animation, ImageFile } from "../model/image.ts";
import {
	animationOf,
	apngFrames,
	gifFrames,
	isAvifSequence,
	svgMoves,
	webpFrames,
} from "./image-animation.ts";

const startsWith = (bytes: Uint8Array, text: string, at = 0): boolean =>
	text.length + at <= bytes.length &&
	[...text].every((char, index) => bytes[at + index] === char.charCodeAt(0));

/** The first characters as text, for the kinds that are text. */
const head = (bytes: Uint8Array, length = 1024): string =>
	new TextDecoder().decode(bytes.subarray(0, length)).replace(/^﻿/, "");

const htmlStart =
	/^\s*(?:<\?xml[^>]*>\s*)?(?:<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>])/i;
const svgStart = /<svg[\s>]/i;

/** `ftyp` brands of still images and image sequences: any other `ftyp` file is a video. */
const imageBrands = new Set([
	"avif",
	"avis",
	"heic",
	"heix",
	"hevc",
	"hevx",
	"mif1",
	"msf1",
]);

/** A file that is not an image at all, from its first bytes: a web page, a video, a PDF. */
function notAnImage(bytes: Uint8Array): ImageFile | undefined {
	if (startsWith(bytes, "%PDF-")) return { kind: "pdf" };
	if (startsWith(bytes, "ftyp", 4)) {
		const brand = String.fromCharCode(...bytes.subarray(8, 12));
		return imageBrands.has(brand) ? undefined : { kind: "video" };
	}
	// Matroska and WebM, Ogg, FLV, and AVI (a RIFF file that is not a WebP).
	if (
		(bytes[0] === 0x1a &&
			bytes[1] === 0x45 &&
			bytes[2] === 0xdf &&
			bytes[3] === 0xa3) ||
		startsWith(bytes, "OggS") ||
		startsWith(bytes, "FLV\x01") ||
		(startsWith(bytes, "RIFF") && startsWith(bytes, "AVI ", 8))
	) {
		return { kind: "video" };
	}
	if (htmlStart.test(head(bytes))) return { kind: "html" };
	return undefined;
}

/** The name an image format goes by here: `jpg` is `jpeg`. */
const formatName = (type: string): string => (type === "jpg" ? "jpeg" : type);

type Measured = { format: string; width?: number; height?: number };

/**
 * What the image reader makes of the bytes. When it cannot decode a file that still starts like a
 * PNG, JPEG, GIF, WebP, AVIF, BMP or SVG, the format is known and the size is not.
 */
function measure(bytes: Uint8Array): Measured | undefined {
	try {
		const { type, width, height } = imageSize(bytes);
		if (type === undefined) return undefined;
		return Number.isFinite(width) && Number.isFinite(height)
			? { format: formatName(type), width, height }
			: { format: formatName(type) };
	} catch {
		return signature(bytes);
	}
}

function signature(bytes: Uint8Array): Measured | undefined {
	if (startsWith(bytes, "\x89PNG\r\n\x1a\n")) return { format: "png" };
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
		return { format: "jpeg" };
	if (startsWith(bytes, "GIF87a") || startsWith(bytes, "GIF89a"))
		return { format: "gif" };
	if (startsWith(bytes, "RIFF") && startsWith(bytes, "WEBP", 8))
		return { format: "webp" };
	if (startsWith(bytes, "BM")) return { format: "bmp" };
	if (startsWith(bytes, "ftyp", 4)) {
		const brand = String.fromCharCode(...bytes.subarray(8, 12));
		if (brand === "avif" || brand === "avis") return { format: "avif" };
	}
	if (svgStart.test(head(bytes, 4096))) return { format: "svg" };
	return undefined;
}

/** Whether the image moves, and how many frames it has when they were counted. */
function motionOf(
	format: string,
	bytes: Uint8Array,
): { animation: Animation; frames?: number } {
	switch (format) {
		case "gif": {
			const count = gifFrames(bytes);
			return { animation: animationOf(count), frames: count.frames };
		}
		case "png": {
			const count = apngFrames(bytes);
			return { animation: animationOf(count), frames: count.frames };
		}
		case "webp": {
			const { flagged, frames } = webpFrames(bytes);
			return {
				animation: flagged || frames > 1 ? "animated" : "still",
				...(frames > 0 ? { frames } : {}),
			};
		}
		case "avif":
			return { animation: isAvifSequence(bytes) ? "animated" : "still" };
		case "svg":
			return {
				animation: svgMoves(new TextDecoder().decode(bytes))
					? "animated"
					: "still",
			};
		default:
			return { animation: "still" };
	}
}

/**
 * What a file is, from its bytes: a web page, a video, a PDF, an image (with its format, size and
 * whether it moves) or something else. The content type and the file name are not looked at, because
 * a host can label a page as `image/png` and a link can end in `.png` and be a page.
 */
export function inspectImage(bytes: Uint8Array): ImageFile {
	const other = notAnImage(bytes);
	if (other !== undefined) return other;
	const measured = measure(bytes);
	if (measured === undefined) return { kind: "unknown" };
	return {
		kind: "image",
		format: measured.format,
		...(measured.width === undefined ? {} : { width: measured.width }),
		...(measured.height === undefined ? {} : { height: measured.height }),
		...motionOf(measured.format, bytes),
	};
}
