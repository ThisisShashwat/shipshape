import {
	type AssetKind,
	type AssetPlatform,
	assetExtensions,
	assetPlatforms,
	assetPlatformWords,
} from "../catalogue/roles.ts";

export type AssetInfo = { kind: AssetKind; platform?: AssetPlatform };

/** Extensions of files that go beside a release, not in place of it. */
const companionExtensions = new Set([
	"sha256",
	"sha512",
	"md5",
	"sig",
	"asc",
	"txt",
	"md",
	"json",
	"yml",
	"yaml",
	"blockmap",
]);

function platformOfName(lowerName: string): AssetPlatform | undefined {
	const words = lowerName.split(/[^a-z0-9]+/);
	return assetPlatforms.find((platform) =>
		assetPlatformWords[platform].some((word) => words.includes(word)),
	);
}

/**
 * What a release file is, from its name alone: an installer, an executable, a mobile package, an
 * archive, a disk image, a ROM or firmware, and the platform it is for. An extension such as `.exe`
 * or `.apk` names the platform; an archive or an extensionless binary is read from words in its
 * name (`win`, `macos`, `linux`).
 */
export function assetInfo(name: string): AssetInfo {
	const lower = name.toLowerCase();
	const extension = lower.slice(lower.lastIndexOf(".") + 1);
	const known = assetExtensions[extension];
	if (known?.kind === "archive") {
		const platform = platformOfName(lower);
		return platform ? { kind: "archive", platform } : { kind: "archive" };
	}
	if (known) return known;
	if (companionExtensions.has(extension)) return { kind: "other" };
	const platform = platformOfName(lower);
	return platform ? { kind: "executable", platform } : { kind: "other" };
}
