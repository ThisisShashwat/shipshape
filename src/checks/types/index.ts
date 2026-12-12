import type { Check } from "../context.ts";
import { desktopChecks } from "./desktop.ts";
import { extensionChecks } from "./extensions.ts";
import { gameChecks } from "./games.ts";
import { gamePlatformChecks } from "./games-platform.ts";
import { installChecks } from "./install.ts";
import { mobileChecks } from "./mobile.ts";
import { packageChecks } from "./packages.ts";
import { webChecks } from "./web.ts";

/** The checks of the rules written for particular project types, by rule id. */
export const typeChecks: Record<string, Check> = {
	...desktopChecks,
	...extensionChecks,
	...gameChecks,
	...gamePlatformChecks,
	...installChecks,
	...mobileChecks,
	...packageChecks,
	...webChecks,
};
