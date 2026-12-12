import { codeChecks } from "./code.ts";
import type { Check } from "./context.ts";
import { descriptionChecks } from "./description.ts";
import { fieldChecks } from "./field.ts";
import { historyChecks } from "./history.ts";
import { licenseChecks } from "./license.ts";
import { playableLinkChecks } from "./playable-link.ts";
import { readmeChecks } from "./readme.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import { readmeLinkChecks } from "./readme-links.ts";
import { reproducibilityChecks } from "./reproducibility.ts";

/** Every check by the id of its rule. Each area adds its own record here as it is written. */
export const checks: ReadonlyMap<string, Check> = new Map(
	Object.entries({
		...fieldChecks,
		...descriptionChecks,
		...codeChecks,
		...historyChecks,
		...licenseChecks,
		...playableLinkChecks,
		...readmeChecks,
		...readmeHowtoChecks,
		...readmeLinkChecks,
		...reproducibilityChecks,
	}),
);
