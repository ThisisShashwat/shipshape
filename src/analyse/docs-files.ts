import { docsFolders } from "../catalogue/library-docs-words.ts";
import { docsFilesRead } from "../catalogue/thresholds.ts";
import type { TreeFacts } from "../model/github.ts";
import { isIgnoredPath } from "./tree.ts";

const markdownExtensions = ["md", "mdx", "markdown"];

/**
 * Words in a docs file's name, best first: the files that say how to install and use a project, and
 * list its functions, come before the rest. A file that names none of them is read last.
 */
const preferredWords = [
	"install",
	"usage",
	"api",
	"reference",
	"getting-started",
	"guide",
	"readme",
	"index",
];

const baseOf = (path: string): string =>
	path.slice(path.lastIndexOf("/") + 1).toLowerCase();

const isMarkdown = (path: string): boolean =>
	markdownExtensions.includes(
		path.slice(path.lastIndexOf(".") + 1).toLowerCase(),
	);

function rankOf(path: string): number {
	const stem = baseOf(path)
		.replace(/\.[^.]+$/, "")
		.replace(/_/g, "-");
	const found = preferredWords.findIndex((word) => stem.includes(word));
	return found === -1 ? preferredWords.length : found;
}

const depth = (path: string): number => path.split("/").length;

/**
 * The Markdown files of a docs folder (`docs/`, `doc/`, `documentation/` at the top of the
 * repository) to read, at most `docsFilesRead`: those named like install, usage or API pages first,
 * then the shallowest, then by name. Empty when the repository has no such folder.
 */
export function docsFilesToRead(tree: TreeFacts): string[] {
	return tree.entries
		.filter(
			(entry) =>
				entry.type === "blob" &&
				isMarkdown(entry.path) &&
				!isIgnoredPath(entry.path) &&
				docsFolders.includes((entry.path.split("/")[0] ?? "").toLowerCase()) &&
				entry.path.includes("/"),
		)
		.map((entry) => entry.path)
		.sort(
			(a, b) =>
				rankOf(a) - rankOf(b) || depth(a) - depth(b) || a.localeCompare(b),
		)
		.slice(0, docsFilesRead);
}
