import { type Loaded, onceLoaded } from "../../model/once-loaded.ts";
import type { ProjectType } from "../../model/project-type.ts";
import type { Check } from "../context.ts";

export type Checks = Readonly<Record<string, Check>>;

/**
 * The checks of the rules written for particular project types, in files the web app fetches only
 * for a project of those types (a maker checking a web app does not download the circuit board
 * reader). The command line bundles them into its one file. `types` is every type that one of the
 * file's rules applies to, which is when it is needed: a test keeps it equal to the catalogue.
 */
export type CheckGroup = Loaded<Checks> & {
	id: string;
	types: readonly ProjectType[];
};

function group(
	id: string,
	types: readonly ProjectType[],
	load: () => Promise<Checks>,
): CheckGroup {
	return { id, types, ...onceLoaded(load) };
}

export const checkGroups: readonly CheckGroup[] = [
	group(
		"hardware",
		["hardware"],
		async () => (await import("./group-hardware.ts")).hardwareChecks,
	),
	group(
		"packages",
		["cli", "library"],
		async () => (await import("./group-packages.ts")).packagesChecks,
	),
	group(
		"apps",
		[
			"game-web",
			"game-download",
			"game-platform",
			"game-roblox",
			"low-level",
			"desktop-app",
			"mobile-app",
		],
		async () => (await import("./group-apps.ts")).appsChecks,
	),
	group(
		"platforms",
		[
			"browser-extension",
			"bot",
			"mod-plugin",
			"docker-image",
			"contribution",
			"self-hosted",
		],
		async () => (await import("./group-platforms.ts")).platformsChecks,
	),
];
