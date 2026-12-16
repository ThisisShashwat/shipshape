import {
	logoFileNames,
	logoFileWords,
	viewFileWords,
} from "../catalogue/readme-words.ts";
import { readmePicturesLoaded } from "../catalogue/thresholds.ts";
import type { ReadmeImage } from "../model/readme.ts";

/** A picture of a README to load: its source as written, and the address to ask for. */
export type PictureTarget = { src: string; address: string };

/**
 * A picture whose source is the page of a file on GitHub (`github.com/o/r/blob/main/a.png`, what
 * the address bar shows). That address answers with a web page, but GitHub shows the picture from
 * the file itself (`.../raw/main/a.png`), so that is the address to ask for.
 */
const filePage =
	/^(https?:\/\/(?:www\.)?github\.com\/[^/?#]+\/[^/?#]+\/)blob\//i;

/**
 * The address a source is loaded from when it is written as a web address. GitHub shows a `//host/...`
 * source over https, so it is asked for that way, and a source that is a file page of a repository
 * from the file (see `filePage`). Anything else (a path in the repository, a `data:` link) is not a
 * web address and gives nothing.
 */
export function pictureAddress(src: string): string | undefined {
	const text = src.trim();
	if (/^https?:\/\//i.test(text)) return text.replace(filePage, "$1raw/");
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

/** The words of a picture's file name: `docs/Logo-Dark_2x.png` is logo, dark and x, `AppIcon.png` is app and icon. */
function fileNameWords(src: string): string[] {
	const path = src.split(/[?#]/)[0] ?? "";
	let name = path.slice(path.lastIndexOf("/") + 1);
	try {
		name = decodeURIComponent(name);
	} catch {
		// keep the name as written
	}
	return name
		.replace(/\.[a-z0-9]+$/i, "")
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.toLowerCase()
		.split(/[^a-z]+/)
		.filter(Boolean);
}

/**
 * Whether a picture's file name says it is the project's logo, icon, banner or header and not a view
 * of the project. Only the file name is read: an alt text of "Anatomy of a tile: icon, name and state"
 * is a screenshot, and an alt text cannot tell a logo from a title card.
 */
export function isLogoPicture(src: string): boolean {
	const words = fileNameWords(src);
	if (words.some((word) => viewFileWords.includes(word))) return false;
	if (words.length === 1 && logoFileNames.includes(words[0] ?? "")) return true;
	return words.some((word) => logoFileWords.includes(word));
}
