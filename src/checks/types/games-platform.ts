import { classifyUrl } from "../../analyse/classify.ts";
import { findHostEntry } from "../../analyse/host.ts";
import { decodedPath, parseWebUrl } from "../../analyse/url.ts";
import { findVideoLinks, type VideoLink } from "../../analyse/video-links.ts";
import { emulatorHosts } from "../../catalogue/hosts.ts";
import type { Facts } from "../../model/facts.ts";
import type { Evidence } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { unreadableLanguageOf } from "../readme-language.ts";
import { list, type Readme, readmeOf } from "../readme-text.ts";
import { standingOf, standingSaid, withStanding } from "../standing-of.ts";
import { buildsOf, namesText, readReleaseFiles } from "./builds.ts";
import { hostCheck } from "./mobile.ts";

/** The online emulator an address is on, if it is on one (Sprig and the like). */
function emulatorOf(address: string): string | undefined {
	const parsed = parseWebUrl(address);
	if (!parsed.ok) return undefined;
	return findHostEntry(
		{ host: parsed.value.host, path: decodedPath(parsed.value.url) },
		emulatorHosts,
	)?.label;
}

/** The emulators a README names in words, or links to. */
function readmeEmulators(readme: Readme): string[] {
	const words = readme.summary?.mentions.emulator ?? [];
	const links = (readme.summary?.links ?? [])
		.map((link) => emulatorOf(link.url))
		.filter((label): label is string => label !== undefined);
	return [...new Set([...words, ...links])];
}

// GAME-EMU-LINK

const romExtension = /\.(?:bin|rom|gb|gbc|gba|nes|sfc|smc|nds|uf2)$/i;

const gameEmuLink: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	const emulator = emulatorOf(href);
	if (emulator !== undefined) {
		return question(
			"Does the link open the emulator with the game already loaded, or a release with the build, the emulator link and the steps?",
			[
				["Emulator host matched", `${emulator} (${web.host})`],
				["Release files", "not needed: the link opens the emulator"],
			],
			{ at: 0, address: href },
		);
	}
	const read = readReleaseFiles(facts, link);
	if ("stop" in read) return read.stop;
	const files = read.files;
	const builds = (files?.assets ?? []).filter(
		(asset) =>
			romExtension.test(asset.name) ||
			buildsOf([asset]).some((build) => build.kind === "rom"),
	);
	const emulators = readmeEmulators(readmeOf(facts));
	const evidence: [string, string][] = [
		[
			"Emulator host matched",
			emulators.length > 0
				? `none in the link; the README names: ${list(emulators, 4)}`
				: "none",
		],
		[
			"Release files",
			files ? `${files.tag}: ${namesText(files.assets)}` : "no release",
		],
	];
	if (builds.length > 0 && emulators.length > 0) {
		return question(
			"Does the link open the emulator with the game already loaded, or a release with the build, the emulator link and the steps?",
			evidence,
		);
	}
	const missing =
		builds.length === 0
			? "a release with the game's build file (.gb, .gba, .nes, .uf2, .bin and the like)"
			: "an emulator link and the steps to run it in the README";
	// With a build in the release, what is missing is words: a README in another language may name the emulator in its own.
	const notEnglish =
		builds.length > 0
			? unreadableLanguageOf(
					facts,
					"an emulator named in the README, or linked, with the steps to run it",
					evidence.map(([label, value]) => ({ label, value })),
				)
			: undefined;
	if (notEnglish !== undefined) return notEnglish;
	return {
		kind: "notMet",
		summary: `The link does not open an online emulator with the game loaded, and there is no ${missing}. Link the emulator with the game already loaded, or release the build and say how to run it.`,
		evidence: evidence.map(([label, value]) => ({ label, value })),
	};
};

// GAME-NO-EMU-VIDEO

function demoVideos(facts: Facts): VideoLink[] {
	const readme = readmeOf(facts);
	return findVideoLinks({
		playableUrl: facts.submission.playableUrl,
		readmeLinks: readme.summary?.links ?? [],
		description: facts.submission.description ?? "",
	}).filter((video) => video.demo);
}

const gameNoEmuVideo: Check = ({ facts }) => {
	const readme = readmeOf(facts);
	if (emulatorOf(facts.submission.playableUrl) !== undefined) {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL opens an online emulator, so no video of the hardware is needed (GAME-EMU-LINK judges it).",
		};
	}
	const videos = demoVideos(facts);
	const first = videos[0];
	if (first === undefined) {
		const emulators = readmeEmulators(readme);
		if (emulators.length > 0) {
			return {
				kind: "notApplicable",
				summary: `The project runs in an emulator (the README names ${list(emulators, 2)}), so no video of the hardware is needed.`,
			};
		}
		const evidence: Evidence[] = [
			{
				label: "The video link and the host check",
				value: readme.missing ? `none found (${readme.missing})` : "none found",
			},
		];
		// A README in another language may say that the game runs in an emulator in its own words.
		return (
			unreadableLanguageOf(
				facts,
				"a mention of an online emulator the project runs in (then no video of the hardware is needed)",
				evidence,
			) ?? {
				kind: "notMet",
				summary:
					"No online emulator is used and no demo video was found in the Playable URL, the README or the description: record the project running on the real device.",
				evidence,
			}
		);
	}
	return question(
		"Does the video clearly show the project working on the real hardware?",
		[
			[
				"The video link and the host check",
				`${first.url}: ${hostCheck(first)}${videos.length > 1 ? `; and ${videos.length - 1} more video link${videos.length > 2 ? "s" : ""}` : ""}`,
			],
		],
		{ at: 0, address: first.url },
	);
};

// GAME-ROBLOX

function robloxLinks(addresses: readonly string[]): string[] {
	return [
		...new Set(
			addresses.filter((address) => classifyUrl(address).service === "roblox"),
		),
	];
}

const gameRoblox: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const readme = readmeOf(facts);
	const page = facts.page?.ok ? facts.page.value : undefined;
	const description = facts.submission.description ?? "";
	const playable = facts.submission.playableUrl.trim();
	const addresses = [
		playable,
		...(readme.summary?.links ?? []).map((link) => link.url),
		...(description.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []),
		...(page?.links ?? []).map((link) => link.href),
	];
	const games = robloxLinks(addresses);
	const videos = [
		...new Set([
			...demoVideos(facts).map((video) => video.url),
			...(page?.links ?? [])
				.map((link) => link.href)
				.filter((address) => classifyUrl(address).kind === "video"),
		]),
	];
	const onGamePage = target.link.service === "roblox";
	const held = page
		? `${page.title ?? "a page"} (${page.text.slice(0, 80) || "no text"})`
		: onGamePage
			? "Roblox pages are built with scripts, so the game page itself could not be read"
			: "the page could not be read here";
	const rows: [string, string][] = [
		["The Roblox link", games[0] ?? "none found"],
		["The video link", videos[0] ?? "none found"],
		["What the page holds", held],
	];
	if (onGamePage) {
		const standing = standingOf(facts, playable);
		const asked = [...rows, ["What Roblox said", standingSaid(standing)]] as [
			string,
			string,
		][];
		if (standing?.ok && standing.value.state === "missing") {
			return {
				kind: "notMet",
				summary: `The Roblox game is not available: ${standing.value.said}. Publish the game and link its page, or correct the link.`,
				evidence: withStanding(rows, "What Roblox said", standing),
			};
		}
		return question(
			standing?.ok
				? `The game's page opens on Roblox (${standing.value.said}). Is it published for all ages, or for 16+ with a demo video linked from the same page?`
				: "Is the Roblox game published (for all ages, or for 16+ with a demo video linked from the same page)?",
			asked,
			{ at: 0, address: games[0] ?? playable },
		);
	}
	const evidence = rows.map(([label, value]) => ({ label, value }));
	if (games.length > 0 && videos.length > 0) {
		return {
			kind: "met",
			summary:
				"The README, the description or the page links both the Roblox game and a demo video: check that the game is published.",
			evidence,
		};
	}
	const missing = [
		...(games.length === 0 ? ["the Roblox game"] : []),
		...(videos.length === 0 ? ["a demo video"] : []),
	];
	return {
		kind: "notMet",
		summary: `The page must link both the game and a demo video, and it does not link ${missing.join(" or ")}. Put the game link and the video link together in the README, the game's description or the video's description.`,
		evidence,
	};
};

export const gamePlatformChecks: Record<string, Check> = {
	"GAME-EMU-LINK": gameEmuLink,
	"GAME-NO-EMU-VIDEO": gameNoEmuVideo,
	"GAME-ROBLOX": gameRoblox,
};
