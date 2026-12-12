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

/** Types that cannot be tried without setting something up on the person's own computer. */
export const localSetupTypes: readonly ProjectType[] = [
	"cli",
	"library",
	"desktop-app",
	"game-download",
	"mod-plugin",
	"self-hosted",
	"low-level",
	"docker-image",
];
