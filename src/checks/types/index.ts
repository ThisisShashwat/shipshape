import type { Check } from "../context.ts";
import { containerChecks } from "./containers.ts";
import { desktopChecks } from "./desktop.ts";
import { extensionChecks } from "./extensions.ts";
import { gameChecks } from "./games.ts";
import { gamePlatformChecks } from "./games-platform.ts";
import { installChecks } from "./install.ts";
import { libraryChecks } from "./libraries.ts";
import { mobileChecks } from "./mobile.ts";
import { modChecks } from "./mods.ts";
import { packageChecks } from "./packages.ts";
import { webChecks } from "./web.ts";

/** The checks of the rules written for particular project types, by rule id. */
export const typeChecks: Record<string, Check> = {
	...containerChecks,
	...desktopChecks,
	...extensionChecks,
	...gameChecks,
	...gamePlatformChecks,
	...installChecks,
	...libraryChecks,
	...mobileChecks,
	...modChecks,
	...packageChecks,
	...webChecks,
};
