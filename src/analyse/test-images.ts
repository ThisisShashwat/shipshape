// Test helpers (synthetic): tiny files built from their byte layout, so the image analysis is tested
// on every format without a binary fixture. They have the structure the readers look at (headers,
// chunks, blocks), not decodable pixels.

const text = (value: string): number[] =>
	[...value].map((char) => char.charCodeAt(0));

const u32be = (value: number): number[] => [
	(value >>> 24) & 0xff,
	(value >>> 16) & 0xff,
	(value >>> 8) & 0xff,
	value & 0xff,
];

const u32le = (value: number): number[] => u32be(value).reverse();

const u16le = (value: number): number[] => [value & 0xff, value >>> 8];

export const bytesOf = (...parts: number[][]): Uint8Array =>
	Uint8Array.from(parts.flat());

function pngChunk(type: string, data: number[] = []): number[] {
	// The checksum is left zero: the readers do not check it.
	return [...u32be(data.length), ...text(type), ...data, 0, 0, 0, 0];
}

const pngSignature = [0x89, ...text("PNG"), 0x0d, 0x0a, 0x1a, 0x0a];

/** A PNG of the given size; `frames` above 1 makes it an APNG with that many frames. */
export function png(width: number, height: number, frames = 1): Uint8Array {
	return bytesOf(
		pngSignature,
		pngChunk("IHDR", [...u32be(width), ...u32be(height), 8, 2, 0, 0, 0]),
		frames > 1 ? pngChunk("acTL", [...u32be(frames), ...u32be(0)]) : [],
		pngChunk("IDAT", [0, 0, 0, 0]),
		pngChunk("IEND"),
	);
}

/** A GIF of the given size with `frames` images, each a descriptor and one empty data block. */
export function gif(width: number, height: number, frames: number): Uint8Array {
	const frame = [
		// Graphic control extension: label, size 4, four bytes, end.
		0x21,
		0xf9,
		0x04,
		0x00,
		0x0a,
		0x00,
		0x00,
		0x00,
		// Image descriptor: separator, left, top, width, height, flags (no local table).
		0x2c,
		0,
		0,
		0,
		0,
		...u16le(width),
		...u16le(height),
		0x00,
		// LZW code size, one data block of two bytes, end of data.
		0x02,
		0x02,
		0x44,
		0x01,
		0x00,
	];
	return bytesOf(
		text("GIF89a"),
		u16le(width),
		u16le(height),
		// Global colour table of 2 entries.
		[0x80, 0x00, 0x00],
		[0, 0, 0, 255, 255, 255],
		...Array.from({ length: frames }, () => frame),
		[0x3b],
	);
}

/** A JPEG of the given size: the markers a reader needs to find the frame header. */
export function jpeg(width: number, height: number): Uint8Array {
	return bytesOf(
		[0xff, 0xd8],
		[0xff, 0xe0, 0x00, 0x10, ...text("JFIF"), 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0],
		[
			0xff,
			0xc0,
			0x00,
			0x11,
			8,
			height >>> 8,
			height & 0xff,
			width >>> 8,
			width & 0xff,
			3,
			1,
			0x22,
			0,
			2,
			0x11,
			1,
			3,
			0x11,
			1,
		],
		[0xff, 0xd9],
	);
}

function riffChunk(type: string, data: number[]): number[] {
	return [
		...text(type),
		...u32le(data.length),
		...data,
		...(data.length % 2 === 1 ? [0] : []),
	];
}

/** A WebP of the given size; `frames` above 0 makes it an animated WebP with that many `ANMF` chunks. */
export function webp(width: number, height: number, frames = 0): Uint8Array {
	const size = (value: number) => [
		(value - 1) & 0xff,
		((value - 1) >>> 8) & 0xff,
		((value - 1) >>> 16) & 0xff,
	];
	const body = [
		...text("WEBP"),
		...riffChunk("VP8X", [
			frames > 0 ? 0x02 : 0x00,
			0,
			0,
			0,
			...size(width),
			...size(height),
		]),
		...(frames > 0 ? riffChunk("ANIM", [0, 0, 0, 0, 0, 0]) : []),
		...Array.from({ length: frames }, () =>
			riffChunk("ANMF", new Array<number>(16).fill(0)),
		).flat(),
	];
	return bytesOf(text("RIFF"), u32le(body.length), body);
}

/** An AVIF file's first box only: enough to name the format and tell a still image from a sequence. */
export function avifBox(sequence = false): Uint8Array {
	const brands = ["avif", "mif1", ...(sequence ? ["avis"] : [])];
	return bytesOf(
		u32be(16 + 4 * brands.length),
		text("ftyp"),
		text(sequence ? "avis" : "avif"),
		u32be(0),
		...brands.map(text),
	);
}

/** A BMP of the given size. */
export function bmp(width: number, height: number): Uint8Array {
	return bytesOf(
		text("BM"),
		u32le(54),
		u32le(0),
		u32le(54),
		u32le(40),
		u32le(width),
		u32le(height),
		u16le(1),
		u16le(24),
		new Array<number>(24).fill(0),
	);
}

export const svg = (body = "", size = 'width="120" height="80"'): Uint8Array =>
	new TextEncoder().encode(
		`<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" ${size}>${body}</svg>`,
	);

export const html = (): Uint8Array =>
	new TextEncoder().encode(
		"<!DOCTYPE html><html><head><title>Photo</title></head><body></body></html>",
	);

export const mp4 = (): Uint8Array =>
	bytesOf(u32be(24), text("ftyp"), text("isom"), u32be(512), text("isomiso2"));

export const webm = (): Uint8Array =>
	bytesOf([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]);

export const pdf = (): Uint8Array =>
	new TextEncoder().encode("%PDF-1.7\n1 0 obj\n");
