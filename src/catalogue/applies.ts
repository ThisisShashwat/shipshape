import { type ProjectType, projectTypes } from "../model/project-type.ts";

/** Every project type except the ones named: "all except contribution" in the requirements tables. */
export function allExcept(...excluded: ProjectType[]): ProjectType[] {
	return projectTypes.filter((type) => !excluded.includes(type));
}
