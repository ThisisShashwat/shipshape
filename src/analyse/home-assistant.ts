import { hacsFile, integrationManifest } from "../catalogue/home-assistant.ts";
import type { TreeFacts } from "../model/github.ts";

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
