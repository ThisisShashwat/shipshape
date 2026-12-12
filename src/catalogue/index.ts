import type { RuleMeta } from "../model/rule.ts";
import { cliAndLibraryRules } from "./rules/cli-libraries.ts";
import { codeRules } from "./rules/code.ts";
import { descriptionRules } from "./rules/description.ts";
import { duplicateRules } from "./rules/duplicates.ts";
import { eligibilityRules } from "./rules/eligibility.ts";
import { extensionBotModRules } from "./rules/extensions-bots-mods.ts";
import { fieldRules } from "./rules/fields.ts";
import { hardwareRules } from "./rules/hardware.ts";
import { historyRules } from "./rules/history.ts";
import { hostRules } from "./rules/hosts.ts";
import { licenseRules } from "./rules/license.ts";
import { mobileAndDesktopRules } from "./rules/mobile-desktop.ts";
import { otherTypeRules } from "./rules/other-types.ts";
import { playableRules } from "./rules/playable.ts";
import { readmeRules } from "./rules/readme.ts";
import { reproducibilityRules } from "./rules/reproducibility.ts";
import { screenshotRules } from "./rules/screenshot.ts";
import { verdictRules } from "./rules/verdicts.ts";
import { webAndGameRules } from "./rules/web-games.ts";

/** Every rule, in the order of the sections of docs/ship-requirements.md. */
export const rules: readonly RuleMeta[] = [
	...fieldRules,
	...codeRules,
	...readmeRules,
	...historyRules,
	...licenseRules,
	...playableRules,
	...webAndGameRules,
	...mobileAndDesktopRules,
	...cliAndLibraryRules,
	...extensionBotModRules,
	...otherTypeRules,
	...hostRules,
	...screenshotRules,
	...descriptionRules,
	...hardwareRules,
	...eligibilityRules,
	...duplicateRules,
	...reproducibilityRules,
	...verdictRules,
];

export const ruleById: ReadonlyMap<string, RuleMeta> = new Map(
	rules.map((rule) => [rule.id, rule]),
);
