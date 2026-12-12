import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import {
	type Build,
	buildsOf,
	buildsText,
	namesText,
	platformNames,
	readReleaseFiles,
} from "./builds.ts";

/** Stores and package pages where a desktop app is published: the shape of the link is enough. */
const desktopStores = new Set([
	"microsoft-store",
	"app-store",
	"homebrew-cask",
	"flathub",
	"snap",
	"apt",
]);

const desktopPlatforms = new Set(["windows", "macos", "linux"]);

const forDesktop = (build: Build) =>
	build.platform !== undefined && desktopPlatforms.has(build.platform);

const deskBuild: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (
		link.kind === "store" &&
		link.service !== undefined &&
		desktopStores.has(link.service)
	) {
		return {
			kind: "met",
			summary: `The Playable URL is a ${link.service} page, where a desktop app is published.`,
			evidence: [{ label: "Playable URL", value: href, url: href }],
		};
	}
	const read = readReleaseFiles(facts, link);
	if ("stop" in read) return read.stop;
	if (read.files === undefined) {
		return {
			kind: "notMet",
			summary:
				"There is no release to download: upload a built installer or executable to a GitHub release.",
			evidence: [{ label: "Releases read", value: "none" }],
		};
	}
	const { tag, assets } = read.files;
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
};

export const desktopChecks: Record<string, Check> = {
	"DESK-BUILD": deskBuild,
};
