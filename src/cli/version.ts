import { name, version } from "../../package.json";

/** The version of the tool, for the reports and the `User-Agent`. */
export const toolVersion: string = version;

export function versionLine(): string {
	return `${name} ${version}`;
}
