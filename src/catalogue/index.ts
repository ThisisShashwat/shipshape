import type { RuleMeta } from "../model/rule.ts";
import { codeRules } from "./rules/code.ts";
import { fieldRules } from "./rules/fields.ts";
import { historyRules } from "./rules/history.ts";
import { licenseRules } from "./rules/license.ts";
import { readmeRules } from "./rules/readme.ts";

/** Every rule, in the order of the sections of docs/ship-requirements.md. */
export const rules: readonly RuleMeta[] = [
	...fieldRules,
	...codeRules,
	...readmeRules,
	...historyRules,
	...licenseRules,
];

export const ruleById: ReadonlyMap<string, RuleMeta> = new Map(
	rules.map((rule) => [rule.id, rule]),
);
