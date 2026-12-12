import {
	expiringFileHosts,
	type VideoExtensionLevel,
	videoDisallowed,
	videoExtensions,
	videoOther,
	videoPreferred,
} from "../catalogue/hosts.ts";
import { notVideoPath, videoLinkPattern } from "../catalogue/video-words.ts";
import type { ReadmeLink } from "../model/readme.ts";
import { classifyUrl } from "./classify.ts";
import { findHostEntry } from "./host.ts";
import { decodedPath, parseWebUrl } from "./url.ts";

export type VideoPlace = "Playable URL" | "README" | "description";

/** How a link came to be taken for a demo video. */
export type VideoBasis =
	/** A video host or a direct video file. */
	| "video"
	/** A Google Drive or Google Docs file: the host is not allowed for a demo video. */
	| "drive"
	/** A Discord or Slack file link: it expires or needs a sign-in. */
	| "expiring";

/** What a video link says about its host and its format, for the two video-host rules. */
export type VideoLink = {
	url: string;
	where: VideoPlace;
	/** The words on the link, when it has any. */
	text: string;
	host: string;
	basis: VideoBasis;
	/**
	 * Whether the link is the demo video itself and not some other file on the same host: a video
	 * host or a video file always is; a Drive link is when it is the Playable URL or says "demo",
	 * "video" and the like, because Drive serves documents too.
	 */
	demo: boolean;
	/** The file extension of a direct video file, and where the format falls: preferred, warn or disallowed. */
	extension?: string;
	format?: VideoExtensionLevel;
	/** The host the guidelines name for a demo video. */
	preferred: boolean;
	/** A host the guidelines do not name, but that works: Loom, Streamable, Dropbox. */
	otherHost?: string;
};

const urlPattern = /https?:\/\/[^\s<>"')\]]+/gi;
const trailingPunctuation = /[.,;:!?]+$/;

/**
 * The web addresses in a free text, without the punctuation that ends a sentence, each with the
 * words just before it ("Watch the video at"), which say what the link is.
 */
function mentionsIn(text: string): { address: string; before: string }[] {
	return [...text.matchAll(urlPattern)].map((match) => ({
		address: match[0].replace(trailingPunctuation, ""),
		before: text.slice(Math.max(0, match.index - 60), match.index),
	}));
}

/** The web addresses in a free text, without the punctuation that ends a sentence. */
export function addressesIn(text: string): string[] {
	return mentionsIn(text).map((mention) => mention.address);
}

function extensionOf(path: string): string | undefined {
	return /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
}

/** An `.mp4` kept in a repository: GitHub serves it from `blob` and `raw` paths. */
function isGithubVideoFile(host: string, path: string): boolean {
	return (
		extensionOf(path) === "mp4" &&
		host === "github.com" &&
		(path.includes("/blob/") || path.includes("/raw/"))
	);
}

/**
 * What a link is, if it is a demo video: a video host or file, a Drive file, or a Discord or Slack
 * file named like a video. Anything else is not a video link.
 */
function videoLinkOf(
	address: string,
	where: VideoPlace,
	text: string,
): VideoLink | undefined {
	const parsed = parseWebUrl(address);
	if (!parsed.ok) return undefined;
	const { url, host } = parsed.value;
	const path = decodedPath(url);
	const place = { host, path };
	const extension = extensionOf(path);
	const format = videoExtensions.find((entry) => entry.extension === extension);
	const named = videoLinkPattern.test(text) || videoLinkPattern.test(path);
	const base = { url: address, where, text, host };
	const withFormat = format
		? { extension: format.extension, format: format.level }
		: {};
	if (findHostEntry(place, videoDisallowed)) {
		if (notVideoPath.test(path)) return undefined;
		return {
			...base,
			basis: "drive",
			demo: where === "Playable URL" || named || format !== undefined,
			preferred: false,
			...withFormat,
		};
	}
	if (findHostEntry(place, expiringFileHosts)) {
		if (!named && !format) return undefined;
		return {
			...base,
			basis: "expiring",
			demo: true,
			preferred: false,
			...withFormat,
		};
	}
	const githubFile = isGithubVideoFile(host, path);
	if (classifyUrl(address).kind !== "video" && !githubFile) return undefined;
	const other = findHostEntry(place, videoOther);
	return {
		...base,
		basis: "video",
		demo: true,
		preferred: githubFile || findHostEntry(place, videoPreferred) !== undefined,
		...withFormat,
		...(other ? { otherHost: other.label } : {}),
	};
}

/**
 * The demo videos a submission links: in the Playable URL, in the README's links and in the
 * description. A link counts once, where it was found first.
 */
export function findVideoLinks(input: {
	playableUrl: string;
	readmeLinks: readonly ReadmeLink[];
	description: string;
}): VideoLink[] {
	const candidates: { address: string; where: VideoPlace; text: string }[] = [
		{ address: input.playableUrl.trim(), where: "Playable URL", text: "" },
		...input.readmeLinks.map((link) => ({
			address: link.url,
			where: "README" as const,
			text: link.text,
		})),
		...mentionsIn(input.description).map(({ address, before }) => ({
			address,
			where: "description" as const,
			text: before,
		})),
	];
	const seen = new Set<string>();
	const found: VideoLink[] = [];
	for (const { address, where, text } of candidates) {
		const key = address.replace(/\/$/, "").toLowerCase();
		if (seen.has(key)) continue;
		const link = videoLinkOf(address, where, text);
		if (link === undefined) continue;
		seen.add(key);
		found.push(link);
	}
	return found;
}
