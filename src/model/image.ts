import type { Fact } from "./fact.ts";

/** Whether an image moves. `unknown`: the format can hold frames and the bytes could not be read to the end. */
export type Animation = "animated" | "still" | "unknown";

/**
 * What the bytes of a file are, from their first bytes and structure alone (never the content type
 * or the file name, which a host can get wrong).
 */
export type ImageFile =
	| {
			kind: "image";
			/** `png`, `jpeg`, `gif`, `webp`, `avif`, `bmp`, `svg`, or the name another format has (`tiff`, `heic`, `ico`, ...). */
			format: string;
			/** Missing when the file starts like an image but could not be decoded, or is an SVG with no size of its own. */
			width?: number;
			height?: number;
			animation: Animation;
			/** How many frames a GIF, APNG or animated WebP has, when it was counted. */
			frames?: number;
	  }
	/** A web page: the link points at a page that shows the image, not at the image. */
	| { kind: "html" }
	| { kind: "video" }
	| { kind: "pdf" }
	/** None of the above: text, an archive, a download. */
	| { kind: "unknown" };

/**
 * What loading the screenshot link showed. A file shipshape read in full (`bytes`), or an image a
 * browser displayed but would not give out (`loaded`: only its size, so whether it moves is unknown).
 * An image that did not load at all is not a `ScreenshotFacts` but an unavailable fact with its `Why`.
 */
export type ScreenshotFacts =
	| {
			kind: "bytes";
			/** The address that finally answered, after redirects. */
			url: string;
			status: number;
			contentType?: string;
			/** The size of the file in bytes. */
			size: number;
			file: ImageFile;
	  }
	| { kind: "loaded"; width: number; height: number };

/** A picture a README shows from a web address, as written there, and what loading it showed. */
export type ReadmePicture = { src: string; load: Fact<ScreenshotFacts> };
