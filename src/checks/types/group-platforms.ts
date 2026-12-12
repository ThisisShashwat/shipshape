import type { Check } from "../context.ts";
import { botChecks } from "./bots.ts";
import { containerChecks } from "./containers.ts";
import { contributionChecks } from "./contributions.ts";
import { extensionChecks } from "./extensions.ts";
import { modChecks } from "./mods.ts";
import { selfHostedChecks } from "./selfhosted.ts";

/** The checks of the rules for what lives on another platform: browser extensions, bots, mods, images, self-hosted services, pull requests. */
export const platformsChecks: Record<string, Check> = {
	...botChecks,
	...containerChecks,
	...contributionChecks,
	...extensionChecks,
	...modChecks,
	...selfHostedChecks,
};
