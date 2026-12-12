import { version } from "../../package.json";

/** Set at build time by vite.config.ts: the short commit the app is built from, or "unknown". */
declare const __COMMIT__: string | undefined;

/** The version of the tool, written into every report. */
export const toolVersion: string = version;

/** The commit this build is from, or "unknown" when it was built without git history. */
export const buildCommit: string =
	typeof __COMMIT__ === "string" && __COMMIT__ !== "" ? __COMMIT__ : "unknown";

/** The version, and the commit when it is known, as the footer says it: `shipshape 0.1.0 (commit abc1234)`. */
export function versionLine(): string {
	return buildCommit === "unknown"
		? `shipshape ${toolVersion}`
		: `shipshape ${toolVersion} (commit ${buildCommit})`;
}
