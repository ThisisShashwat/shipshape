import { assetInfo } from "../analyse/assets.ts";
import type { AssetPlatform } from "../catalogue/roles.ts";
import type {
	ReleaseAsset,
	ReleaseFacts,
	ReleaseSummary,
} from "../model/github.ts";
import type { Evidence } from "../model/outcome.ts";
import type { UrlClass } from "../model/url.ts";
import type { Check } from "./context.ts";
import { linkIsDead } from "./playable-probe.ts";
import { playableTarget, stepAside } from "./playable-url.ts";
import { counted } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

/** Words that mark a release file as the source and not something to run: `app-src.zip`, `source.tar.gz`. */
const sourceWords = new Set(["src", "source", "sources"]);

export const isSourceAsset = (name: string): boolean =>
	name
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.some((word) => sourceWords.has(word));

/** Files that go beside a release (a checksum, notes), not in place of one. */
export const isBuilt = (asset: ReleaseAsset): boolean =>
	!isSourceAsset(asset.name) && assetInfo(asset.name).kind !== "other";

/** What a release link points at: a release, a file in one, or nothing there. */
type Linked =
	| { found: "release"; release: ReleaseSummary }
	| { found: "file"; release: ReleaseSummary; asset: ReleaseAsset }
	| { found: "nothing"; why: string };

/** The release a GitHub releases link shows: the newest, the latest stable one, the one tagged, or a file of it. */
function linkedRelease(link: UrlClass, facts: ReleaseFacts): Linked {
	const published = facts.releases.filter((release) => !release.draft);
	const tagged = (tag: string | undefined) =>
		published.find((release) => release.tag === tag);
	switch (link.service) {
		case "github-latest-release": {
			const latest = published.find((release) => !release.prerelease);
			return latest
				? { found: "release", release: latest }
				: {
						found: "nothing",
						why: "GitHub's latest-release page has no release to show",
					};
		}
		case "github-release-tag": {
			const release = tagged(link.ids.tag);
			return release
				? { found: "release", release }
				: {
						found: "nothing",
						why: `no release has the tag ${link.ids.tag ?? ""}`,
					};
		}
		case "github-release-asset": {
			const release = tagged(link.ids.tag);
			const asset = release?.assets.find((item) => item.name === link.ids.file);
			return release && asset
				? { found: "file", release, asset }
				: {
						found: "nothing",
						why: `no uploaded file ${link.ids.file ?? ""} in the release ${link.ids.tag ?? ""}`,
					};
		}
		default: {
			const newest = published[0];
			return newest
				? { found: "release", release: newest }
				: { found: "nothing", why: "the repository has no releases" };
		}
	}
}

/**
 * The files of the release the Playable URL shows (or of its one file), or of the newest published
 * release when the link is not a release. Nothing when there is no such release.
 */
export function releaseFilesOf(
	link: UrlClass,
	releases: ReleaseFacts,
): { tag: string; assets: ReleaseAsset[] } | undefined {
	if (link.kind !== "release") {
		const newest = releases.releases.find((release) => !release.draft);
		return newest ? { tag: newest.tag, assets: newest.assets } : undefined;
	}
	const linked = linkedRelease(link, releases);
	if (linked.found === "nothing") return undefined;
	return {
		tag: linked.release.tag,
		assets: linked.found === "file" ? [linked.asset] : linked.release.assets,
	};
}

const sameRepository = (a: string | undefined, b: string | undefined) =>
	a !== undefined && b !== undefined && a.toLowerCase() === b.toLowerCase();

/** The release pages of the hosts whose links name no release shipshape reads yet: a person checks them. */
const unreadReleasePages = new Set(["gitlab-releases", "codeberg-releases"]);
const isUnreadReleasePage = (link: UrlClass): boolean =>
	link.kind === "release" &&
	link.service !== undefined &&
	unreadReleasePages.has(link.service);

const assetEvidence = (assets: ReleaseAsset[]): Evidence => ({
	label: "Release files",
	value:
		assets.length === 0
			? "none (only GitHub's automatic source code archives)"
			: assets
					.slice(0, 6)
					.map((asset) => asset.name)
					.join(", ") +
				(assets.length > 6 ? `, and ${assets.length - 6} more` : ""),
});

const playNotSourceRelease: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link } = target;
	if (link.kind !== "release") {
		return {
			kind: "notApplicable",
			summary: "The Playable URL is not a link to a release.",
		};
	}
	if (isUnreadReleasePage(link)) {
		return {
			kind: "unavailable",
			why: { reason: "unsupported-host", host: link.host },
			summary: `Releases on ${link.host} are not read yet, so whether this one carries a built file is for a person to check.`,
			evidence: [{ label: "Playable URL", value: link.host }],
		};
	}
	const releases = gathered(facts.releases, "The releases");
	if (!releases.ok) return unreadable("The releases", releases);
	const mine = facts.code.ok ? facts.code.value : undefined;
	const where = `${link.ids.owner ?? "?"}/${link.ids.repo ?? "?"}`;
	if (
		mine &&
		!(
			sameRepository(link.ids.owner, mine.owner) &&
			sameRepository(link.ids.repo, mine.name)
		)
	) {
		return {
			kind: "borderline",
			summary: `The link is the releases page of another repository (${where}), and shipshape read only ${mine.owner}/${mine.name}'s releases: open it and check that a built file is attached.`,
			evidence: [{ label: "Releases of", value: where }],
		};
	}
	const linked = linkedRelease(link, releases.value);
	if (linked.found === "nothing") {
		return {
			kind: "notMet",
			summary: `There is nothing to download at this link: ${linked.why}.`,
			evidence: [
				{
					label: "Releases read",
					value: String(releases.value.releases.length),
					source: releases.source,
				},
			],
		};
	}
	if (linked.found === "file") {
		return {
			kind: "met",
			summary: `The link is an uploaded file of the release ${linked.release.tag} (${linked.asset.name}).`,
			evidence: [assetEvidence([linked.asset])],
		};
	}
	const { assets, tag } = linked.release;
	const evidence = [
		{ label: "Release", value: tag, source: releases.source },
		assetEvidence(assets),
	];
	if (assets.length === 0) {
		return {
			kind: "notMet",
			summary: `The release ${tag} has no uploaded file: only the automatic source code archives, which nobody can try.`,
			evidence,
		};
	}
	if (!assets.some(isBuilt)) {
		const source = assets.every((asset) => isSourceAsset(asset.name));
		return {
			kind: "borderline",
			summary: source
				? `Every file of the release ${tag} is named like source code. Attach a built version that people can run.`
				: `No file of the release ${tag} looks like something to run (an installer, an executable, a package or an archive of a build).`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The release ${tag} carries ${counted(assets.length, "uploaded file")}, including a built one.`,
		evidence,
	};
};

const storePlatforms: Record<string, AssetPlatform> = {
	"play-store": "android",
	"play-testing": "android",
	"app-store": "ios",
	testflight: "ios",
	"microsoft-store": "windows",
	"homebrew-cask": "macos",
	flathub: "linux",
	snap: "linux",
	apt: "linux",
};

/** A way to run the project that the link itself shows: a hosted site, a package, a store, a test release. */
function platformsOfLink(link: UrlClass): string[] {
	switch (link.kind) {
		case "hosted":
			return ["web"];
		case "package":
			return ["any (a package)"];
		case "store":
		case "test-release": {
			const platform = link.service ? storePlatforms[link.service] : undefined;
			return [platform ?? `any (${link.service ?? "a store"})`];
		}
		case "invite":
			return ["web (a bot on a server)"];
		default:
			return [];
	}
}

/** The platforms of a release's built files, and whether some file is built for a platform it does not name. */
function platformsOfRelease(assets: ReleaseAsset[]): {
	platforms: AssetPlatform[];
	unnamed: boolean;
} {
	const platforms = new Set<AssetPlatform>();
	let unnamed = false;
	for (const asset of assets.filter(isBuilt)) {
		const info = assetInfo(asset.name);
		if (info.platform) platforms.add(info.platform);
		else unnamed = true;
	}
	return { platforms: [...platforms], unnamed };
}

const playOnePlatform: Check = (context) => {
	const { facts } = context;
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link } = target;
	const found = new Set<string>(platformsOfLink(link));
	// A hosted site that does not answer is not a way to run the project (PLAY-REACHABLE says why).
	const dead = link.kind === "hosted" && linkIsDead(context);
	if (dead) found.delete("web");
	let unnamed = false;
	const releases = facts.releases;
	if (isUnreadReleasePage(link)) {
		return {
			kind: "unavailable",
			why: { reason: "unsupported-host", host: link.host },
			summary: `Releases on ${link.host} are not read yet, so the platforms of this release are for a person to check.`,
			evidence: [{ label: "Playable URL", value: link.host }],
		};
	}
	if (link.kind === "release") {
		const read = gathered(releases, "The releases");
		if (!read.ok) return unreadable("The releases", read);
	}
	if (releases?.ok) {
		const linked =
			link.kind === "release" ? linkedRelease(link, releases.value) : undefined;
		const release =
			linked === undefined
				? releases.value.releases.find((item) => !item.draft)
				: linked.found === "nothing"
					? undefined
					: linked.release;
		const assets =
			linked?.found === "file" ? [linked.asset] : (release?.assets ?? []);
		const fromRelease = platformsOfRelease(assets);
		for (const platform of fromRelease.platforms) found.add(platform);
		unnamed = fromRelease.unnamed;
	}
	const list = [...found];
	const shown = [
		...list,
		...(unnamed && list.length === 0
			? ["a built file (platform not named)"]
			: []),
	];
	const notCounted: Evidence[] = dead
		? [
				{
					label: "Not counted",
					value: "the hosted link, which does not answer",
				},
			]
		: [];
	if (shown.length === 0) {
		return {
			kind: "notMet",
			summary: dead
				? "No way to run the project was found: the hosted link does not answer (the rule that checks the link says how), so it is not counted, and no release offers a built file."
				: "No way to run the project was found: the link is not a hosted version, a package, a store page, or a release with a built file.",
			evidence: [{ label: "Platforms found", value: "none" }, ...notCounted],
		};
	}
	return {
		kind: "met",
		summary: `Ways to run the project: ${shown.join(", ")}. One platform is enough.${dead ? " The hosted link does not answer, so it is not counted." : ""}`,
		evidence: [
			{ label: "Platforms found", value: shown.join(", ") },
			...notCounted,
		],
	};
};

export const playableReleaseChecks: Record<string, Check> = {
	"PLAY-NOT-SOURCE-RELEASE": playNotSourceRelease,
	"PLAY-ONE-PLATFORM": playOnePlatform,
};
