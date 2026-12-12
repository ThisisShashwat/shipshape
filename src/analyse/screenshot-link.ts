import { expiringFileHosts, videoExtensions } from "../catalogue/hosts.ts";
import {
	expiringQuerySets,
	notImageExtensions,
	signedInFileHosts,
	type ViewerPage,
	viewerPages,
} from "../catalogue/screenshot-links.ts";
import type { CodeRepo, WebUrlProblem } from "../model/code-url.ts";
import { findHostEntry, hostMatches } from "./host.ts";
import { decodedPath, parseWebUrl, type WebUrl } from "./url.ts";

/** The screenshot link as the rules meet it: not given, no web address, or a web link. */
export type ShotLink =
	| { kind: "empty" }
	/** `blob:`, `data:` and `file:` links only work where they were made. */
	| { kind: "local"; scheme: "blob" | "data" | "file" }
	| {
			kind: "invalid";
			problem: Exclude<WebUrlProblem, "empty">;
			text: string;
			suggestion?: string;
	  }
	| { kind: "web"; web: WebUrl };

const localSchemes = ["blob", "data", "file"] as const;

export function readShotLink(text: string): ShotLink {
	const trimmed = text.trim();
	const parsed = parseWebUrl(trimmed);
	if (parsed.ok) return { kind: "web", web: parsed.value };
	if (parsed.problem === "empty") return { kind: "empty" };
	const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed)?.[1]?.toLowerCase();
	const local = localSchemes.find((name) => name === scheme);
	if (parsed.problem === "unsupported-scheme" && local !== undefined) {
		return { kind: "local", scheme: local };
	}
	return {
		kind: "invalid",
		problem: parsed.problem,
		text: trimmed,
		...(parsed.suggestion === undefined
			? {}
			: { suggestion: parsed.suggestion }),
	};
}

/** The part after the last dot of the path's last segment, in lower case: `shot.PNG` is `png`. */
export function extensionOf(web: WebUrl): string | undefined {
	const last = decodedPath(web.url).split("/").at(-1) ?? "";
	const dot = last.lastIndexOf(".");
	return dot > 0 && dot < last.length - 1
		? last.slice(dot + 1).toLowerCase()
		: undefined;
}

/** Is the file a video or a PDF by its extension? Then it is not an image, whatever else is true. */
export function notAnImageByName(web: WebUrl): string | undefined {
	const extension = extensionOf(web);
	if (extension === undefined) return undefined;
	const isVideo = videoExtensions.some(
		(entry) => entry.extension === extension,
	);
	return isVideo || notImageExtensions.includes(extension)
		? extension
		: undefined;
}

/** The page of an image host that shows the image, when the link is one. */
export function viewerPageOf(web: WebUrl): ViewerPage | undefined {
	const path = decodedPath(web.url);
	return viewerPages.find(
		(page) =>
			page.hosts.some((host) => hostMatches(web.host, host)) &&
			page.path.test(path) &&
			!Object.entries(page.unlessQuery ?? {}).some(
				([name, value]) => web.url.searchParams.get(name) === value,
			),
	);
}

/** Why a link stops working, when it does: a host that expires files, or a signed query. */
export function expiryOf(web: WebUrl): string | undefined {
	const host = findHostEntry({ host: web.host }, expiringFileHosts);
	if (host !== undefined) return host.label;
	const names = new Set(
		[...web.url.searchParams.keys()].map((name) => name.toLowerCase()),
	);
	const signed = expiringQuerySets.find((set) =>
		set.every((name) => names.has(name)),
	);
	return signed === undefined
		? undefined
		: `a signed link (${signed.join(" and ")})`;
}

/** The sign-in-only file host a link is on, if it is on one. */
export function signedInHostOf(web: WebUrl): string | undefined {
	return findHostEntry({ host: web.host }, signedInFileHosts)?.label;
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Does the link serve a file of the project's own repository: `raw.githubusercontent.com/owner/repo/`,
 * `github.com/owner/repo/raw/`, or the repository's own GitHub Pages site? Such an image lives as long as the repository.
 */
export function inOwnRepository(web: WebUrl, repo: CodeRepo): boolean {
	if (repo.provider !== "github") return false;
	const parts = decodedPath(web.url).split("/").filter(Boolean);
	const [owner, name, kind] = parts;
	if (web.host === "raw.githubusercontent.com") {
		return (
			owner !== undefined &&
			name !== undefined &&
			sameName(owner, repo.owner) &&
			sameName(name, repo.name)
		);
	}
	if (web.host === "github.com") {
		return (
			owner !== undefined &&
			name !== undefined &&
			sameName(owner, repo.owner) &&
			sameName(name, repo.name) &&
			(kind === "raw" ||
				(kind === "blob" && web.url.searchParams.get("raw") === "true"))
		);
	}
	// The repository's own Pages site: `owner.github.io/repo/...`, or `owner.github.io` for the user site.
	const pagesOwner = /^([^.]+)\.github\.io$/.exec(web.host)?.[1];
	if (pagesOwner === undefined || !sameName(pagesOwner, repo.owner)) {
		return false;
	}
	return (
		(owner !== undefined && sameName(owner, repo.name)) ||
		sameName(repo.name, `${pagesOwner}.github.io`)
	);
}
