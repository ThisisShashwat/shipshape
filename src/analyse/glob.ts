const escapeRegExp = (text: string) =>
	text.replace(/[.+^${}()|[\]\\]/g, "\\$&");

/** `*` is any run of letters except a slash, `**` any run including slashes (a double star followed by a slash may also be no folder at all), `?` one letter; everything else is itself. */
function toRegExp(glob: string): RegExp {
	const source = glob
		.toLowerCase()
		.split(/(\*\*\/|\*\*|\*|\?)/)
		.map((part) => {
			switch (part) {
				case "**/":
					return "(?:.*/)?";
				case "**":
					return ".*";
				case "*":
					return "[^/]*";
				case "?":
					return "[^/]";
				default:
					return escapeRegExp(part);
			}
		})
		.join("");
	return new RegExp(`^${source}$`);
}

/**
 * Does a path match a glob, without regard to case. A glob with no slash names a file in any folder
 * (`bom.csv` finds `pcb/BOM.csv`); one with a slash is matched against the whole path, and one that
 * starts with a slash names a file at the top only (`/license.*` finds `LICENSE.md`, not
 * `src/license.ts`).
 */
export function globMatches(glob: string, path: string): boolean {
	const top = glob.startsWith("/");
	const target =
		top || glob.includes("/") ? path : path.slice(path.lastIndexOf("/") + 1);
	return toRegExp(top ? glob.slice(1) : glob).test(target.toLowerCase());
}

/** The paths that match any of the globs, in the order given. */
export function matchingPaths(
	globs: readonly string[],
	paths: readonly string[],
): string[] {
	return paths.filter((path) => globs.some((glob) => globMatches(glob, path)));
}
