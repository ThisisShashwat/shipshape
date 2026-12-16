/** The file names of each folder of a list of paths, as written (the top of the repository is a folder too). */
export function folderNames(paths: readonly string[]): string[][] {
	const names = new Map<string, string[]>();
	for (const path of paths) {
		const slash = path.lastIndexOf("/");
		const folder = path.slice(0, slash + 1);
		const files = names.get(folder) ?? [];
		files.push(path.slice(slash + 1));
		names.set(folder, files);
	}
	return [...names.values()];
}

/** Whether one folder holds a file whose name matches each of the patterns: files that mean something side by side. */
export const folderHoldsAll = (
	folders: readonly (readonly string[])[],
	patterns: readonly RegExp[],
): boolean =>
	folders.some((names) =>
		patterns.every((pattern) => names.some((name) => pattern.test(name))),
	);
