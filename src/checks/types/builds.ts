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

export const namesText = (assets: readonly ReleaseAsset[]): string =>
	assets.length === 0
		? "none (only GitHub's automatic source code archives)"
		: assets
				.slice(0, 6)
				.map((asset) => asset.name)
				.join(", ") +
			(assets.length > 6 ? `, and ${assets.length - 6} more` : "");
