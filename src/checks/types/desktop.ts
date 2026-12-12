import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { desktopBuildOutcome, readReleaseFiles } from "./builds.ts";

/** Stores and package pages where a desktop app is published: the shape of the link is enough. */
const desktopStores = new Set([
	"microsoft-store",
	"app-store",
	"homebrew-cask",
	"flathub",
	"snap",
	"apt",
]);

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
	return desktopBuildOutcome(read.files);
};

export const desktopChecks: Record<string, Check> = {
	"DESK-BUILD": deskBuild,
};
