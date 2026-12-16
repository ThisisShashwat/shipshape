import {
	addOnFolderFiles,
	addOnRepositoryFile,
	hacsFile,
	integrationManifest,
} from "../catalogue/home-assistant.ts";
import type { TreeFacts } from "../model/github.ts";
import { folderHoldsAll, folderNames } from "./folders.ts";

/** Whether some path of the repository's tree matches, compared in lower case. */
export const treeHas = (
	tree: TreeFacts | undefined,
	pattern: RegExp,
): boolean =>
	tree?.entries.some((entry) => pattern.test(entry.path.toLowerCase())) ??
	false;

/** Whether the repository is one for HACS (Home Assistant's community store): a `hacs.json` or an integration's folder at the top. */
export const isHacsRepository = (tree: TreeFacts | undefined): boolean =>
	treeHas(tree, hacsFile) || treeHas(tree, integrationManifest);

/** Whether the repository is one of Home Assistant add-ons: a `repository.yaml` at the top, or the files of one add-on side by side in a folder (a repository that holds the one add-on has no `repository.yaml`). */
export const isAddOnRepository = (tree: TreeFacts | undefined): boolean =>
	treeHas(tree, addOnRepositoryFile) ||
	folderHoldsAll(
		folderNames((tree?.entries ?? []).map((entry) => entry.path.toLowerCase())),
		addOnFolderFiles,
	);
