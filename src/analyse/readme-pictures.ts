import { readmePicturesLoaded } from "../catalogue/thresholds.ts";
import type { ReadmeImage } from "../model/readme.ts";

/** A picture of a README to load: its source as written, and the address to ask for. */
export type PictureTarget = { src: string; address: string };

/**
 * The address a source is loaded from when it is written as a web address. GitHub shows a `//host/...`
 * source over https, so it is asked for that way. Anything else (a path in the repository, a `data:`
 * link) is not a web address and gives nothing.
 */
export function pictureAddress(src: string): string | undefined {
	const text = src.trim();
	if (/^https?:\/\//i.test(text)) return text;
	if (text.startsWith("//")) return `https:${text}`;
	return undefined;
}

/**
 * The pictures of a README worth loading: the first few that are not badges and are hosted at a web
 * address. A picture that is a file of the repository is looked up in the file list instead, and a
 * source repeated in the README is asked for once.
 */
export function picturesToLoad(
	images: readonly ReadmeImage[],
): PictureTarget[] {
	const targets: PictureTarget[] = [];
	for (const image of images) {
		if (image.badge || image.localPath !== undefined) continue;
		const address = pictureAddress(image.src);
		if (address === undefined || targets.some((t) => t.src === image.src)) {
			continue;
		}
		targets.push({ src: image.src, address });
		if (targets.length === readmePicturesLoaded) break;
	}
	return targets;
}
