import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { AppliesTo } from "../model/rule.ts";

/** Every project type except the ones named: "all except contribution" in the requirements tables. */
export function allExcept(...excluded: ProjectType[]): ProjectType[] {
	return projectTypes.filter((type) => !excluded.includes(type));
}

/**
 * Whether a rule applies to a project of the given types (a project can have more than one: it is
 * enough that one of them fits). When no type is known, only the rules written for `all` and for
 * `software` apply: a rule written for particular types cannot be judged until the person says what
 * the project is, and the engine does not give a verdict until then.
 */
export function appliesToTypes(
	appliesTo: AppliesTo,
	types: readonly ProjectType[],
): boolean {
	if (appliesTo === "all") return true;
	if (types.length === 0) return appliesTo === "software";
	if (appliesTo === "software")
		return types.some((type) => type !== "hardware");
	return types.some((type) => appliesTo.includes(type));
}
