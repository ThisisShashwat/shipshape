import { findVideoLinks, type VideoLink } from "../../analyse/video-links.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Fact } from "../../model/fact.ts";
import type { Facts } from "../../model/facts.ts";
import type { Evidence, Outcome } from "../../model/outcome.ts";
import type { ProbeFacts } from "../../model/playable.ts";
import type { UrlClass } from "../../model/url.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { readmeOf } from "../readme-text.ts";
import { buildsOf, namesText, readReleaseFiles } from "./builds.ts";

/** Where the demo of a mobile app stands, best form first (docs/ship-requirements.md, MOB-DEMO-FORM). */
type Tier = {
	tier: "store" | "test release" | "APK or IPA release" | "video" | "none";
	/** What was found, for evidence: the service and what is wrong, when something is. */
	detail: string;
};

const stores = new Set(["play-store", "app-store"]);

function hasMobilePackage(facts: Facts, link: UrlClass): Tier | Outcome {
	const read = readReleaseFiles(facts, link);
	if ("stop" in read) return read.stop;
	const packages = buildsOf(read.files?.assets ?? []).filter(
		(build) => build.kind === "mobile-package",
	);
	if (packages.length > 0) {
		return {
			tier: "APK or IPA release",
			detail: `the release ${read.files?.tag ?? ""} has ${packages.map((p) => p.name).join(", ")}`,
		};
	}
	return {
		tier: "none",
		detail: read.files
			? `the release ${read.files.tag} has no APK or IPA (files: ${namesText(read.files.assets)})`
			: "the repository has no release",
	};
}

const isOutcome = (found: Tier | Outcome): found is Outcome => "kind" in found;

/** The tier of the Playable URL, or the outcome that ends the rule when the releases could not be read. */
function tierOf(facts: Facts, link: UrlClass): Tier | Outcome {
	const service = link.service ?? "a store";
	if (link.kind === "store" && link.service && stores.has(link.service)) {
		return { tier: "store", detail: `${service} listing` };
	}
	if (link.kind === "test-release") {
		return { tier: "test release", detail: `${service} link` };
	}
	if (link.kind === "release") return hasMobilePackage(facts, link);
	if (link.kind === "video") {
		return { tier: "video", detail: "a link to a video" };
	}
	return {
		tier: "none",
		detail: `the link is ${link.kind}, not a mobile form`,
	};
}

/** What the probe says about the listing, for the evidence of the first two tiers. */
function statusText(playable: Fact<ProbeFacts> | undefined): string {
	if (playable === undefined) return "not read";
	if (!playable.ok) return `not read (${whyText(playable.why)})`;
	if (!playable.value.readable) {
		return "not read (this browser cannot see what a store page answers)";
	}
	return `status ${playable.value.status}`;
}

const mobDemoForm: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const found = tierOf(facts, link);
	if (isOutcome(found)) return found;
	const rows: [string, string][] = [
		["The tier", `${found.tier} (${found.detail})`],
		[
			"The URL shape",
			`${link.kind}${link.service ? `: ${link.service}` : ""}, ${web.host}`,
		],
		["The HTTP status (CLI)", statusText(facts.playable)],
	];
	const evidence: Evidence[] = rows.map(([label, value]) => ({ label, value }));
	switch (found.tier) {
		case "store":
		case "test release":
			return question(
				"Is the store listing or test release live and open to the public?",
				rows,
			);
		case "APK or IPA release":
			return {
				kind: "met",
				summary: `The demo is a release with a built APK or IPA: MOB-SIDELOAD-STEPS checks that the README says how to install it.`,
				evidence,
			};
		case "video":
			return {
				kind: "borderline",
				summary:
					"The demo is a video, the last resort: a store listing, a test release or an APK or IPA come first. MOB-VIDEO-LAST-RESORT asks whether they were impossible.",
				evidence,
			};
		case "none":
			return {
				kind: "notMet",
				summary: `The Playable URL is not an accepted form for a mobile app (${found.detail}): link a store listing, a TestFlight or Play test link, or a release with an APK or IPA, and a video only when none of those is possible.`,
				evidence,
			};
	}
};

// MOB-SIDELOAD-STEPS

const mobSideloadSteps: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const found = tierOf(facts, target.link);
	if (isOutcome(found)) return found;
	if (found.tier !== "APK or IPA release") {
		return {
			kind: "notApplicable",
			summary: `The demo is not an APK or IPA release (${found.tier === "none" ? "MOB-DEMO-FORM says so" : found.tier}).`,
		};
	}
	const readme = readmeOf(facts);
	const steps = readme.summary?.mentions.sideload ?? [];
	const evidence: Evidence[] = [
		{ label: "The release", value: found.detail },
		{
			label: "Sideloading words in the README",
			value: steps.length > 0 ? steps.join(", ") : (readme.missing ?? "none"),
		},
	];
	return steps.length > 0
		? {
				kind: "met",
				summary: `The README has words about installing the APK or IPA (${steps.join(", ")}): check that they are step by step.`,
				evidence,
			}
		: {
				kind: "notMet",
				summary:
					"The demo is an APK or IPA but the README does not say how to install it: add the steps (allow installs from unknown sources, or use adb install; AltStore or Xcode on iOS).",
				evidence,
			};
};

// MOB-VIDEO-LAST-RESORT

/** What an allowed or disallowed video host looks like, in a phrase. */
export function hostCheck(video: VideoLink): string {
	if (video.basis === "drive") {
		return "Google Drive: not an allowed host, it often does not play for a reviewer";
	}
	if (video.basis === "expiring") {
		return "a link that expires or needs a sign-in: not an allowed host";
	}
	if (video.format === "disallowed" || video.format === "warn") {
		return `a .${video.extension} file: a format some devices cannot play without conversion`;
	}
	if (video.preferred) return `${video.host}: a host the guidelines name`;
	if (video.otherHost) {
		return `${video.otherHost}: works, but the guidelines do not name it`;
	}
	return `${video.host}: a host the guidelines do not name`;
}

const mobVideoLastResort: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	if (target.link.kind !== "video") {
		return {
			kind: "notApplicable",
			summary: "The Playable URL is not a video.",
		};
	}
	const video = findVideoLinks({
		playableUrl: facts.submission.playableUrl,
		readmeLinks: [],
		description: "",
	})[0];
	const href = target.web.url.href;
	return question(
		"Were the store, test and APK or IPA forms impossible, and does the video show every feature?",
		[
			["The host check", video ? hostCheck(video) : "a video host"],
			["The video link", href],
		],
		{ at: 1, address: href },
	);
};

export const mobileChecks: Record<string, Check> = {
	"MOB-DEMO-FORM": mobDemoForm,
	"MOB-SIDELOAD-STEPS": mobSideloadSteps,
	"MOB-VIDEO-LAST-RESORT": mobVideoLastResort,
};
