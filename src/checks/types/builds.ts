import { assetInfo } from "../../analyse/assets.ts";
import type { AssetKind, AssetPlatform } from "../../catalogue/roles.ts";
import type { Facts } from "../../model/facts.ts";
import type { ReleaseAsset } from "../../model/github.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { UrlClass } from "../../model/url.ts";
import { isBuilt, releaseFilesOf } from "../playable-release.ts";
import { gathered, unreadable } from "../unreadable.ts";

export type ReleaseFiles = { tag: string; assets: ReleaseAsset[] };

/**
 * The files of the release a rule judges (the one the Playable URL shows, or the newest), or the
 * outcome that ends the rule when the releases could not be read. No release at all is `files:
 * undefined`, which is a finding and not a failure to read.
 */
export function readReleaseFiles(
	facts: Facts,
	link?: UrlClass,
): { files: ReleaseFiles | undefined } | { stop: Outcome } {
	const releases = gathered(facts.releases, "The releases");
	if (!releases.ok) return { stop: unreadable("The releases", releases) };
	return { files: releaseFilesOf(link ?? notAReleaseLink, releases.value) };
}

/** What the newest release is read as when the Playable URL does not point at a release. */
const notAReleaseLink: UrlClass = { kind: "hosted", host: "", ids: {} };

/** A built release file: what it is, and the platform when its name or extension says so. */
export type Build = { name: string; kind: AssetKind; platform?: AssetPlatform };

export function buildsOf(assets: readonly ReleaseAsset[]): Build[] {
	return assets.filter(isBuilt).map((asset) => {
		const info = assetInfo(asset.name);
		return {
			name: asset.name,
			kind: info.kind,
			...(info.platform === undefined ? {} : { platform: info.platform }),
		};
	});
}

export const platformNames: Record<AssetPlatform, string> = {
	windows: "Windows",
	macos: "macOS",
	linux: "Linux",
	android: "Android",
	ios: "iOS",
};

/** `game.exe (Windows); game.zip (platform not named)`, at most four files. */
export function buildsText(builds: readonly Build[]): string {
	if (builds.length === 0) return "none";
	const shown = builds
		.slice(0, 4)
		.map(
			(build) =>
				`${build.name} (${build.platform ? platformNames[build.platform] : "platform not named"})`,
		);
	return builds.length > 4
		? `${shown.join("; ")}; and ${builds.length - 4} more`
		: shown.join("; ");
}

const desktopPlatforms = new Set<AssetPlatform>(["windows", "macos", "linux"]);

const forDesktop = (build: Build) =>
	build.platform !== undefined && desktopPlatforms.has(build.platform);

/**
 * What a release's files say about a build for Windows, macOS or Linux: the judgement DESK-BUILD
 * and CLI-RELEASE share. No release at all, only source, and a built file that does not say which
 * system it is for are each told apart.
 */
export function desktopBuildOutcome(files: ReleaseFiles | undefined): Outcome {
	if (files === undefined) {
		return {
			kind: "notMet",
			summary:
				"There is no release to download: upload a built installer or executable to a GitHub release.",
			evidence: [{ label: "Releases read", value: "none" }],
		};
	}
	const { tag, assets } = files;
	const builds = buildsOf(assets);
	const evidence = [
		{ label: "Release", value: tag },
		{ label: "Release files", value: namesText(assets) },
		{ label: "Builds found", value: buildsText(builds) },
	];
	const named = builds.filter(forDesktop);
	if (named.length > 0) {
		const platforms = [
			...new Set(
				named.map((build) => platformNames[build.platform ?? "windows"]),
			),
		];
		return {
			kind: "met",
			summary: `The release ${tag} has a build for ${platforms.join(", ")}. One platform is enough.`,
			evidence,
		};
	}
	if (builds.some((build) => build.platform === undefined)) {
		return {
			kind: "borderline",
			summary: `The release ${tag} has a built file, but nothing says which system it is for: put Windows, macOS or Linux in the file name, or say it in the README.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `The release ${tag} has no build for Windows, macOS or Linux: only ${assets.length === 0 ? "GitHub's automatic source code archives" : "files that are not desktop builds"}.`,
		evidence,
	};
}

export const namesText = (assets: readonly ReleaseAsset[]): string =>
	assets.length === 0
		? "none (only GitHub's automatic source code archives)"
		: assets
				.slice(0, 6)
				.map((asset) => asset.name)
				.join(", ") +
			(assets.length > 6 ? `, and ${assets.length - 6} more` : "");
