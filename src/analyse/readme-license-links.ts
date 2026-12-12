import { licensePath } from "../catalogue/roles.ts";
import type { ReadmeLink } from "../model/readme.ts";

/** An address that leaves the repository: a scheme, `//host`, a fragment alone, or a path from the root. */
const outside = /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i;

/**
 * The license files a README links to by a path inside the repository (`[LICENSE](LICENSE)`,
 * `./LICENSE.md#top`), as written, each once. A link to a license file is a claim that the file is
 * there, which the caller can check against the file list.
 */
export function licenseLinksIn(links: readonly ReadmeLink[]): string[] {
	const paths = links
		.map((link) =>
			link.url
				.trim()
				.replace(/^\.\//, "")
				.replace(/[#?].*$/, ""),
		)
		.filter(
			(path) =>
				path !== "" &&
				!outside.test(path) &&
				licensePath.test(path.toLowerCase()),
		);
	return [...new Set(paths)];
}
