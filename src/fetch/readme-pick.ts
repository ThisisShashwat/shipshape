import type { TreeEntry } from "../model/github.ts";

/** The name of the README among the files of a folder, the way a person would pick: Markdown first. */
export function pickReadme(entries: readonly TreeEntry[]): string | undefined {
	const order = [
		"readme.md",
		"readme.markdown",
		"readme.rst",
		"readme.txt",
		"readme",
	];
	const files = entries.filter(
		(entry) => entry.type === "blob" && !entry.path.includes("/"),
	);
	for (const wanted of order) {
		const found = files.find((entry) => entry.path.toLowerCase() === wanted);
		if (found) return found.path;
	}
	return files.find((entry) => /^readme(\.|$)/i.test(entry.path))?.path;
}
