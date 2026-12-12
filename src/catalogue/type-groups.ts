import type { ProjectType } from "../model/project-type.ts";

/**
 * Types whose setup is "open the link": the README passes the set-up and run rules by linking to
 * the Playable URL (the first column of the README-SETUP row of docs/ship-requirements.md).
 */
export const hostedTypes: readonly ProjectType[] = [
	"web-app",
	"game-web",
	"game-roblox",
	"browser-extension",
	"mobile-app",
	"bot",
];

/**
 * Types whose usual way in is a listing page on a host (Modrinth, the VS Code Marketplace): they
 * are installed from the page, so a README that links the Playable URL, the listing, has pointed
 * to the set-up. Only when the Playable URL is a store or listing link.
 */
export const listedTypes: readonly ProjectType[] = ["mod-plugin"];

/**
 * Types that people get by downloading a file (an installer, an archive, a build) from a release or
 * a store page. A "Download" section that links to the file is how their README sets them up: the
 * steps are the download page's, and running the installer needs no command.
 */
export const downloadedTypes: readonly ProjectType[] = [
	"desktop-app",
	"game-download",
	"game-platform",
	"mod-plugin",
];

/**
 * Types that cannot be tried without setting something up on the person's own computer, so a README
 * with no set-up or usage steps fails for them and only warns for the others. A game for download
 * is not here: the guidelines ask a game for instructions on how to play it and, "if applicable",
 * how to set it up or download it, and allow them in the README or on the page the game is hosted
 * on (itch.io, say), which the README rules do not read (GAME-HOWTO and INSTALL-STEPS do).
 */
export const localSetupTypes: readonly ProjectType[] = [
	"cli",
	"library",
	"desktop-app",
	"mod-plugin",
	"self-hosted",
	"low-level",
	"docker-image",
];
