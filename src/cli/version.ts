import { name, version } from "../../package.json";

export function versionLine(): string {
	return `${name} ${version}`;
}
