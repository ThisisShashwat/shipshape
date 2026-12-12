import type { Check } from "../context.ts";
import { libraryChecks } from "./libraries.ts";
import { packageChecks } from "./packages.ts";

/** The checks of the rules for command line tools and libraries: the release, the registry page, the entry point and the documented names. */
export const packagesChecks: Record<string, Check> = {
	...libraryChecks,
	...packageChecks,
};
