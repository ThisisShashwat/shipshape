import { entryFilesToRead, reexportedFilesToRead } from "../analyse/exports.ts";
import type { Fact } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { at, type Reader, read } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

const label = "Library entry files";

/**
 * Read the files that hold a library's public names: the entry points its manifest names, or the
 * usual ones (`src/index.ts`, a package's `__init__.py`, `src/lib.rs`), and then the few files an
 * entry file re-exports everything from, because a barrel file declares no names itself. They are
 * chosen from the tree and the manifests already read, and fetched from raw.githubusercontent.com,
 * one request each. A failure to read the second set leaves the first.
 */
export async function readEntryFiles(
	reader: Reader,
	facts: {
		repo: Fact<RepoFacts>;
		tree: Fact<TreeFacts>;
		files: Fact<FileTexts>;
	},
): Promise<Fact<FileTexts>> {
	const { repo, tree, files } = facts;
	if (!repo.ok) {
		return unavailable(repo.why, at(label, repo.source.url), reader.now);
	}
	const here = at(label, repo.value.htmlUrl);
	if (!tree.ok) return unavailable(tree.why, here, reader.now);
	const { owner, name, defaultBranch } = repo.value;
	const fetch = (paths: string[]) =>
		read(reader, here, () =>
			reader.github.getFileTexts(owner, name, defaultBranch, paths),
		);
	const first = await fetch(
		entryFilesToRead(files.ok ? files.value : {}, tree.value),
	);
	if (!first.ok) return first;
	const more = reexportedFilesToRead(first.value, tree.value);
	if (more.length === 0) return first;
	const second = await fetch(more);
	return second.ok
		? { ...first, value: { ...first.value, ...second.value } }
		: first;
}
