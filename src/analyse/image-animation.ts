import type { Animation } from "../model/image.ts";

/** What a walk through a file's frames found: how many, and whether the walk reached the end of the file. */
export type FrameCount = { frames: number; complete: boolean };

const ascii = (bytes: Uint8Array, at: number, length: number): string =>
	String.fromCharCode(...bytes.subarray(at, at + length));

function u32be(bytes: Uint8Array, at: number): number {
	return (
		((bytes[at] ?? 0) * 2 ** 24 +
			((bytes[at + 1] ?? 0) << 16) +
			((bytes[at + 2] ?? 0) << 8) +
			(bytes[at + 3] ?? 0)) >>>
		0
	);
}

function u32le(bytes: Uint8Array, at: number): number {
	return (
		((bytes[at + 3] ?? 0) * 2 ** 24 +
			((bytes[at + 2] ?? 0) << 16) +
			((bytes[at + 1] ?? 0) << 8) +
			(bytes[at] ?? 0)) >>>
		0
	);
}

/** Where the data sub-blocks that start at `at` end (after the zero-length block), or `undefined` when the file stops first. */
function endOfSubBlocks(bytes: Uint8Array, at: number): number | undefined {
	let next = at;
	while (next < bytes.length) {
		const size = bytes[next] ?? 0;
		next += 1 + size;
		if (size === 0) return next <= bytes.length ? next : undefined;
	}
	return undefined;
}

const colourTableBytes = (flags: number): number =>
	flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0;

/**
 * Count the frames of a GIF by walking its blocks: each image descriptor (`0x2C`) is one frame.
 * The walk stops at the trailer, or at the end of the data; a block that makes no sense ends it
 * early with `complete: false`.
 */
export function gifFrames(bytes: Uint8Array): FrameCount {
	if (bytes.length < 13) return { frames: 0, complete: false };
	let at = 13 + colourTableBytes(bytes[10] ?? 0);
	let frames = 0;
	while (at < bytes.length) {
		const block = bytes[at];
		if (block === 0x3b) return { frames, complete: true };
		let next: number | undefined;
		if (block === 0x21) {
			next = endOfSubBlocks(bytes, at + 2);
		} else if (block === 0x2c && at + 10 <= bytes.length) {
			frames += 1;
			// The descriptor (10 bytes), a local colour table, one byte of LZW code size, then the data.
			next = endOfSubBlocks(
				bytes,
				at + 10 + colourTableBytes(bytes[at + 9] ?? 0) + 1,
			);
		}
		if (next === undefined) return { frames, complete: false };
		at = next;
	}
	return { frames, complete: true };
}

/**
 * The frames of an APNG: its `acTL` chunk, which has to come before the first `IDAT`, says how many.
 * A PNG with no such chunk has one.
 */
export function apngFrames(bytes: Uint8Array): FrameCount {
	let at = 8;
	while (at + 8 <= bytes.length) {
		const type = ascii(bytes, at + 4, 4);
		if (type === "acTL") {
			return { frames: u32be(bytes, at + 8), complete: true };
		}
		if (type === "IDAT" || type === "IEND")
			return { frames: 1, complete: true };
		at += 12 + u32be(bytes, at);
	}
	return { frames: 1, complete: false };
}

/**
 * The frames of a WebP: the `VP8X` flags say whether it is animated, and each `ANMF` chunk is one
 * frame. A file that says it is animated but has no frame chunk (cut short) counts none.
 */
export function webpFrames(bytes: Uint8Array): FrameCount & {
	flagged: boolean;
} {
	let at = 12;
	let flagged = false;
	let frames = 0;
	while (at + 8 <= bytes.length) {
		const type = ascii(bytes, at, 4);
		const size = u32le(bytes, at + 4);
		if (type === "VP8X" && ((bytes[at + 8] ?? 0) & 0x02) !== 0) flagged = true;
		if (type === "ANMF") frames += 1;
		at += 8 + size + (size % 2);
	}
	return { frames, complete: at >= bytes.length, flagged };
}

/** Does an AVIF file declare an image sequence (the `avis` brand, as the major or a compatible brand)? */
export function isAvifSequence(bytes: Uint8Array): boolean {
	const boxEnd = Math.min(u32be(bytes, 0), bytes.length);
	if (ascii(bytes, 4, 4) !== "ftyp") return false;
	if (ascii(bytes, 8, 4) === "avis") return true;
	for (let at = 16; at + 4 <= boxEnd; at += 4) {
		if (ascii(bytes, at, 4) === "avis") return true;
	}
	return false;
}

const svgMotion = /<animate|<set[\s/>]|@keyframes|\banimation\s*:/i;

/** Does an SVG hold animation: a SMIL element (`<animate>`, `<animateTransform>`, `<set>`) or CSS animation? */
export function svgMoves(text: string): boolean {
	return svgMotion.test(text);
}

/** The animation of a counted file: more than one frame moves; one frame is still; a file the walk could not finish is unknown. */
export function animationOf({ frames, complete }: FrameCount): Animation {
	if (frames > 1) return "animated";
	return complete ? "still" : "unknown";
}
