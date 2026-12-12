import type { RuleMeta } from "../model/rule.ts";
import { codeRules } from "./rules/code.ts";
import { fieldRules } from "./rules/fields.ts";

/** Every rule, in the order of the sections of docs/ship-requirements.md. */
export const rules: readonly RuleMeta[] = [...fieldRules, ...codeRules];

export const ruleById: ReadonlyMap<string, RuleMeta> = new Map(
	rules.map((rule) => [rule.id, rule]),
);
