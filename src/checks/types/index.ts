import type { Check } from "../context.ts";
import { botChecks } from "./bots.ts";
import { containerChecks } from "./containers.ts";
import { contributionChecks } from "./contributions.ts";
import { desktopChecks } from "./desktop.ts";
import { extensionChecks } from "./extensions.ts";
import { gameChecks } from "./games.ts";
import { gamePlatformChecks } from "./games-platform.ts";
import { hardwareBomChecks } from "./hardware-bom.ts";
import { hardwareBuildChecks } from "./hardware-build.ts";
import { hardwarePartsChecks } from "./hardware-parts.ts";
import { hardwarePcbChecks } from "./hardware-pcb.ts";
import { installChecks } from "./install.ts";
import { libraryChecks } from "./libraries.ts";
import { lowLevelChecks } from "./lowlevel.ts";
import { mobileChecks } from "./mobile.ts";
import { modChecks } from "./mods.ts";
import { packageChecks } from "./packages.ts";
import { selfHostedChecks } from "./selfhosted.ts";
import { webChecks } from "./web.ts";

/** The checks of the rules written for particular project types, by rule id. */
export const typeChecks: Record<string, Check> = {
	...botChecks,
	...containerChecks,
	...contributionChecks,
	...desktopChecks,
	...extensionChecks,
	...gameChecks,
	...gamePlatformChecks,
	...hardwareBomChecks,
	...hardwareBuildChecks,
	...hardwarePartsChecks,
	...hardwarePcbChecks,
	...installChecks,
	...libraryChecks,
	...lowLevelChecks,
	...mobileChecks,
	...modChecks,
	...packageChecks,
	...selfHostedChecks,
	...webChecks,
};
