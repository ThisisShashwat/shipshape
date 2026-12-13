import { namesLicense, providerName } from "../catalogue/provider-names.ts";
import type { Facts } from "../model/facts.ts";

/** The host the project's code is on, for a message about what it shows or cuts: GitHub when the Code URL is not a repository link. */
export const hostName = (facts: Pick<Facts, "code">): string =>
	facts.code.ok ? providerName[facts.code.value.provider] : "GitHub";

/** Whether the host's own answer names a license, so that "the host detected none" is something it said (Codeberg's has no such field). */
export const hostNamesLicense = (facts: Pick<Facts, "code">): boolean =>
	facts.code.ok ? namesLicense[facts.code.value.provider] : true;
