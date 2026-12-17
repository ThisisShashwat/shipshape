import type { TreeFacts } from "../model/github.ts";
import { treeRoles } from "./tree.ts";

/**
 * A project that is a page opened from its own files: an `index.html` at the top and no package
 * manifest anywhere (so nothing to install and nothing to build). A site with a `package.json`, a
 * `pyproject.toml` or the like is not one, whatever its README says about opening a page.
 */
export function isStaticPage(tree: TreeFacts): boolean {
	return (
		tree.entries.some(
			(entry) =>
				entry.type === "blob" && entry.path.toLowerCase() === "index.html",
		) && treeRoles(tree).manifests.length === 0
	);
}
