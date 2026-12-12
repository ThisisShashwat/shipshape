import { findHostEntry } from "../../analyse/host.ts";
import { decodedPath } from "../../analyse/url.ts";
import { termsIn } from "../../analyse/words.ts";
import { ephemeralHosts, webDisallowed } from "../../catalogue/hosts.ts";
import { mentionTerms } from "../../catalogue/readme-words.ts";
import type { Evidence } from "../../model/outcome.ts";
import type { ItchFacts } from "../../model/playable.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { unreadableLanguage } from "../readme-language.ts";
import { readmeOf } from "../readme-text.ts";
import { gathered, unreadable } from "../unreadable.ts";
import {
	buildsOf,
	buildsText,
	namesText,
	platformNames,
	readReleaseFiles,
} from "./builds.ts";

// GAME-DL-BUILD

const gameDlBuild: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link } = target;
	const onItch = link.service === "itch";
	const page = onItch ? gathered(facts.page, "The itch.io page") : undefined;
	const itch: ItchFacts | undefined = page?.ok ? page.value.itch : undefined;
	const itchText = !onItch
		? "not an itch.io link"
		: itch === undefined
			? "the page could not be read here"
			: itch.platforms.length > 0
				? `downloads for ${itch.platforms.join(", ")}`
				: "no downloads listed";
	if (itch !== undefined && itch.platforms.length > 0) {
		return {
			kind: "met",
			summary: `The itch.io page offers downloads for ${itch.platforms.join(", ")}.`,
			evidence: [{ label: "The itch.io page", value: itchText }],
		};
	}
	const read = readReleaseFiles(facts, onItch ? undefined : link);
	if ("stop" in read) return read.stop;
	const { files } = read;
	const builds = buildsOf(files?.assets ?? []);
	const evidence: Evidence[] = [
		{
			label: "Release files",
			value: files ? `${files.tag}: ${namesText(files.assets)}` : "no release",
		},
		{ label: "Builds found", value: buildsText(builds) },
		...(onItch ? [{ label: "The itch.io page", value: itchText }] : []),
	];
	const named = builds.filter((build) => build.platform !== undefined);
	if (named.length > 0) {
		const platforms = [
			...new Set(
				named.map((build) => platformNames[build.platform ?? "windows"]),
			),
		];
		return {
			kind: "met",
			summary: `The release ${files?.tag ?? ""} has a build for ${platforms.join(", ")}.`,
			evidence,
		};
	}
	if (builds.length > 0) {
		return {
			kind: "borderline",
			summary: `The release ${files?.tag ?? ""} has a built file, but nothing says which system it is for: put Windows, macOS or Linux in the file name or say it in the README.`,
			evidence,
		};
	}
	if (onItch && page !== undefined && !page.ok) {
		return unreadable("The itch.io page", page);
	}
	// A game that plays in the browser, lists no download, and reads as a web game too (the types
	// were detected, not chosen by the person) is a web game: a build is not asked for here, and
	// GAME-WEB-HOST judges the page. A person who chose the types has said what it is.
	if (
		itch?.browserPlay === true &&
		facts.types.chosen.includes("game-web") &&
		!facts.types.overridden
	) {
		return {
			kind: "notApplicable",
			summary:
				"The itch.io page has a browser version and lists no download, and the project reads as a web game too, so no downloadable build is asked for here (GAME-WEB-HOST judges the page). If it is meant to be downloaded as well, choose the game (download) type yourself.",
		};
	}
	return {
		kind: "notMet",
		summary:
			"No built game was found: only source code. Upload a build for Windows, macOS or Linux to a release or your itch.io page.",
		evidence,
	};
};

// GAME-WEB-HOST

const gameWebHost: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	const evidence: Evidence[] = [
		{ label: "Playable URL", value: href, url: href },
	];
	if (link.kind !== "hosted") {
		return {
			kind: "notMet",
			summary: `A web game has to open in the browser from its link, and this is ${link.kind === "unknown" ? "not a link that plays a game" : `a ${link.kind} link`}.`,
			evidence,
		};
	}
	const where = { host: web.host, path: decodedPath(web.url) };
	const bad =
		findHostEntry(where, webDisallowed) ?? findHostEntry(where, ephemeralHosts);
	if (bad !== undefined) {
		return {
			kind: "notMet",
			summary: `The game is on ${bad.label}, a host the guidelines do not allow for a web project.`,
			evidence,
		};
	}
	if (link.service !== "itch") {
		return {
			kind: "met",
			summary: `The game is hosted at ${web.host}, a host nothing rules out (HOST-WEB-DISALLOWED, HOST-WEB-SLOW and HOST-WEB-EPHEMERAL judge the host).`,
			evidence,
		};
	}
	const page = gathered(facts.page, "The itch.io page");
	if (!page.ok) return unreadable("The itch.io page", page);
	const itch = page.value.itch;
	if (itch === undefined) {
		return {
			kind: "borderline",
			summary:
				"The link ends on a page that is not an itch.io game page, so whether it plays in the browser is for a person to check.",
			evidence,
		};
	}
	evidence.push({
		label: "The itch.io page",
		value: itch.browserPlay
			? "has a browser version (a Run game box)"
			: `no browser version${itch.platforms.length > 0 ? `, downloads for ${itch.platforms.join(", ")}` : ""}`,
	});
	return itch.browserPlay
		? {
				kind: "met",
				summary: "The itch.io page has a browser version of the game.",
				evidence,
			}
		: {
				kind: "notMet",
				summary:
					"The itch.io page has no browser version, only downloads: turn on 'playable in the browser' for an HTML5 upload.",
				evidence,
			};
};

// GAME-HOWTO

const howtoWords = ["how to play", "controls", "instructions", "how to"];

const gameHowto: Check = ({ facts }) => {
	const readme = readmeOf(facts);
	const headings =
		readme.summary?.sections
			.filter((section) => section.kinds.includes("controls"))
			.map((section) => section.heading) ?? [];
	const keys = readme.summary?.mentions.controls ?? [];
	const page = gathered(facts.page, "The Playable URL's page");
	const terms = [...howtoWords, ...keys];
	const onPage = page.ok ? termsIn(page.value.text, terms) : [];
	const itch = page.ok ? page.value.itch : undefined;
	// The description is the game's own text, so every control word counts there; the first 2,000
	// characters of a whole page also hold buttons and menus, where "click" says nothing about the game.
	const inDescription =
		itch === undefined
			? []
			: termsIn(itch.description, [...howtoWords, ...mentionTerms.controls]);
	const evidence: Evidence[] = [
		{
			label: "README",
			value:
				headings.length > 0
					? `a heading: ${headings.join(", ")}`
					: keys.length > 0
						? `names the controls: ${keys.join(", ")}`
						: (readme.missing ?? "no controls or how-to-play section"),
		},
		{
			label: "Hosting page",
			value: page.ok
				? onPage.length > 0
					? `mentions: ${onPage.join(", ")}`
					: "no controls found in the page text"
				: "not read here",
		},
		...(itch === undefined
			? []
			: [
					{
						label: "itch.io description",
						value:
							itch.description === ""
								? "the page has no description box"
								: inDescription.length > 0
									? `mentions: ${inDescription.join(", ")}`
									: "no controls found in the description",
					},
				]),
	];
	if (
		headings.length > 0 ||
		keys.length > 0 ||
		onPage.length > 0 ||
		inDescription.length > 0
	) {
		return {
			kind: "met",
			summary:
				"The README or the game's page says how to play (a controls section or the keys and mouse actions).",
			evidence,
		};
	}
	// A README or page in another language says how to play in words this rule does not know.
	const source = facts.readme?.ok ? facts.readme.source : undefined;
	const notEnglish =
		readme.summary === undefined || source === undefined
			? undefined
			: unreadableLanguage(
					readme.summary.language,
					"a 'How to play' or controls section",
					{ url: source.url, source },
					evidence,
				);
	if (notEnglish !== undefined) return notEnglish;
	return page.ok
		? {
				kind: "notMet",
				summary:
					"Neither the README nor the game's page says how to play. Add a 'How to play' section with the controls (keys, mouse, buttons) and the goal.",
				evidence,
			}
		: {
				kind: "borderline",
				summary:
					"The README does not say how to play, and the game's page was not read here, so it may say so there.",
				evidence,
			};
};

export const gameChecks: Record<string, Check> = {
	"GAME-DL-BUILD": gameDlBuild,
	"GAME-WEB-HOST": gameWebHost,
	"GAME-HOWTO": gameHowto,
};
