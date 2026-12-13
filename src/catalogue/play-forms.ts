import type { ProjectType } from "../model/project-type.ts";
import type { UrlKind } from "../model/url.ts";

/**
 * Which forms of link each project type accepts as its Playable URL: the table at the start of
 * section 7 of docs/ship-requirements.md, which reads Hack Club's "What makes a project shipped".
 */
export type AcceptedForms = {
	kinds: readonly UrlKind[];
	/** For `hosted`: only these services (an itch.io page that holds a download, not any website). */
	hostedServices?: readonly string[];
};

export const acceptedForms: Readonly<Record<ProjectType, AcceptedForms>> = {
	"web-app": { kinds: ["hosted"] },
	"game-web": { kinds: ["hosted"] },
	"game-download": {
		kinds: ["release", "hosted"],
		hostedServices: ["itch"],
	},
	// An online emulator link, a release with the build, or a video when no emulator exists.
	"game-platform": { kinds: ["hosted", "release", "video"] },
	// The published game, or a page (README, game page, video page) that links both the game and a demo video.
	"game-roblox": { kinds: ["store", "repo", "hosted", "video"] },
	// In the order the guidelines prefer: store, test release, signed build, video.
	"mobile-app": { kinds: ["store", "test-release", "release", "video"] },
	"desktop-app": { kinds: ["release", "store"] },
	cli: { kinds: ["package", "release"] },
	library: { kinds: ["package"] },
	// A ZIP or CRX release only while a store review is pending.
	"browser-extension": { kinds: ["store", "release"] },
	bot: { kinds: ["invite", "hosted"] },
	// A built release only where the platform charges a publishing fee.
	"mod-plugin": { kinds: ["store", "release"] },
	"docker-image": { kinds: ["store"] },
	"low-level": { kinds: ["release", "video"] },
	// The live project, or the specific part of it.
	contribution: { kinds: ["hosted", "package", "store", "release"] },
	"self-hosted": { kinds: ["hosted", "store", "package"] },
	hardware: { kinds: ["repo", "hosted", "video"] },
};

/** A form of link, as a phrase for a report. */
export const formNames: Readonly<Record<UrlKind, string>> = {
	hosted: "a hosted site or app",
	release: "a GitHub release",
	package: "a package page",
	store: "a store or listing page",
	"test-release": "a test release link (TestFlight or a Play test track)",
	invite: "a bot invite link",
	video: "a video",
	repo: "a repository page",
	notebook: "a hosted notebook",
	unknown: "a link of another kind (a profile, a file share, a search page)",
};

/** The hosts whose release pages are told apart in a report. */
export const releaseHosts: Readonly<Record<string, string>> = {
	"github.com": "GitHub",
	"gitlab.com": "GitLab",
	"codeberg.org": "Codeberg",
};

/** The form of one link as a phrase: a release is named for the host it is on, as `a GitLab release`. */
export function formName(link: { kind: UrlKind; host: string }): string {
	if (link.kind !== "release") return formNames[link.kind];
	const host = releaseHosts[link.host];
	return host ? `a ${host} release` : "a release";
}

/**
 * The types for which a video may be the Playable URL: the guidelines allow it where no emulator
 * exists (platform games and low-level software), as the last resort for a mobile app, and for a
 * Roblox game when the page also links the game.
 */
export const videoAllowedTypes: readonly ProjectType[] = [
	"game-platform",
	"low-level",
	"mobile-app",
	"game-roblox",
];
