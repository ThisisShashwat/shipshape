import { boilerplatePaths, supportRoles } from "../catalogue/roles.ts";
import type { TreeFacts } from "../model/github.ts";
import { isIgnoredPath, treeRoles } from "./tree.ts";

export type RepositoryContent = {
	/** The files that are not boilerplate (a README, a license, ignore lists, `.github`) or other people's code. */
	files: string[];
	/** Among them is source code, a build manifest, or a design file of some kind. */
	recognised: boolean;
};

/** What a repository holds besides the files every repository has. */
export function repositoryContent(tree: TreeFacts): RepositoryContent {
	const files = tree.entries
		.filter((entry) => entry.type === "blob" && !isIgnoredPath(entry.path))
		.map((entry) => entry.path)
		.filter(
			(path) =>
				!boilerplatePaths.some((pattern) => pattern.test(path.toLowerCase())),
		);
	const roles = treeRoles({
		...tree,
		entries: tree.entries.filter((entry) => files.includes(entry.path)),
	});
	const designRole = Object.entries(roles.roles).some(
		([role, paths]) =>
			paths.length > 0 && !supportRoles.some((support) => support === role),
	);
	return {
		files,
		recognised:
			Object.keys(roles.sourceFiles).length > 0 ||
			roles.manifests.length > 0 ||
			designRole,
	};
}
