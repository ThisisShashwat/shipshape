import type { ChangedFile } from "../model/github.ts";

/**
 * The files of a unified diff (the text `git diff` and a host's `.diff` address give), each with the
 * lines it added and removed. A file's path is its new one (its old one when it was deleted); a
 * binary file, which has no hunk, has no lines.
 */
export function parseUnifiedDiff(text: string): ChangedFile[] {
	const files: ChangedFile[] = [];
	let current: ChangedFile | undefined;
	let oldPath = "";
	let inHunk = false;
	for (const line of text.split("\n")) {
		if (line.startsWith("diff --git ")) {
			current = { path: pathOfHeader(line), additions: 0, deletions: 0 };
			files.push(current);
			oldPath = "";
			inHunk = false;
		} else if (current === undefined) {
		} else if (inHunk && line.startsWith("@@")) {
			// The next hunk of the same file.
		} else if (!inHunk && line.startsWith("@@")) {
			inHunk = true;
		} else if (inHunk && line.startsWith("+")) {
			current.additions += 1;
		} else if (inHunk && line.startsWith("-")) {
			current.deletions += 1;
		} else if (!inHunk) {
			if (line.startsWith("rename to ")) {
				current.path = line.slice("rename to ".length);
			} else if (line.startsWith("--- a/")) {
				oldPath = line.slice("--- a/".length);
			} else if (line.startsWith("+++ b/")) {
				current.path = line.slice("+++ b/".length);
			} else if (line === "+++ /dev/null") {
				current.path = oldPath;
			}
		}
	}
	return files;
}

/** The path a `diff --git a/<path> b/<path>` line names, when both sides are the same (a rename is corrected by a later line). */
function pathOfHeader(line: string): string {
	const rest = line.slice("diff --git ".length);
	const length = Math.floor((rest.length - 5) / 2);
	return length > 0 ? rest.slice(2, 2 + length) : rest;
}
