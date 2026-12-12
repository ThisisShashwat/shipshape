import type { RuleMeta } from "../model/rule.ts";
import { codeRules } from "./rules/code.ts";
import { descriptionRules } from "./rules/description.ts";
import { fieldRules } from "./rules/fields.ts";
import { historyRules } from "./rules/history.ts";
import { hostRules } from "./rules/hosts.ts";
import { licenseRules } from "./rules/license.ts";
import { playableRules } from "./rules/playable.ts";
import { readmeRules } from "./rules/readme.ts";
import { screenshotRules } from "./rules/screenshot.ts";

/** Every rule, in the order of the sections of docs/ship-requirements.md. */
export const rules: readonly RuleMeta[] = [
	...fieldRules,
	...codeRules,
	...readmeRules,
	...historyRules,
	...licenseRules,
	...playableRules,
	...hostRules,
	...screenshotRules,
	...descriptionRules,
];

export const ruleById: ReadonlyMap<string, RuleMeta> = new Map(
	rules.map((rule) => [rule.id, rule]),
);
