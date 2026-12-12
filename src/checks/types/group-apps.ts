import type { Check } from "../context.ts";
import { desktopChecks } from "./desktop.ts";
import { gameChecks } from "./games.ts";
import { gamePlatformChecks } from "./games-platform.ts";
import { installChecks } from "./install.ts";
import { lowLevelChecks } from "./lowlevel.ts";
import { mobileChecks } from "./mobile.ts";

/** The checks of the rules for what a person plays or installs: games, desktop and mobile apps, low-level projects. */
export const appsChecks: Record<string, Check> = {
	...desktopChecks,
	...gameChecks,
	...gamePlatformChecks,
	...installChecks,
	...lowLevelChecks,
	...mobileChecks,
};
