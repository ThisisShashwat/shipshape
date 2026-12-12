// Test helpers (synthetic): the releases fact of a hand-made check.
import type { Facts } from "../../model/facts.ts";
import { read } from "../test-facts.ts";

/** One release `v1.0` with files of the given names (and sizes in bytes), as the releases fact. */
export function release(
	...files: [string, number?][]
): Pick<Facts, "releases"> {
	return {
		releases: read({
			releases: [
				{
					tag: "v1.0",
					draft: false,
					prerelease: false,
					assets: files.map(([name, size]) => ({
						name,
						size: size ?? 1000,
						contentType: "application/octet-stream",
						downloads: 0,
					})),
				},
			],
			truncated: false,
		}),
	};
}

/** A repository with no release at all. */
export const noReleases: Pick<Facts, "releases"> = {
	releases: read({ releases: [], truncated: false }),
};
