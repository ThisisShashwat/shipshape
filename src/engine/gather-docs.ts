import { docsFilesToRead } from "../analyse/docs-files.ts";
import type { Fact } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { at, type Reader, read } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

const label = "Docs files";

/**
 * Read a few Markdown files of the repository's docs folder, chosen from the tree: the ones named
 * like install, usage or API pages first. They are fetched from raw.githubusercontent.com, one
 * request each, none against the API limit. A repository with no docs folder reads nothing.
 */
export async function readDocsFiles(
	reader: Reader,
	facts: { repo: Fact<RepoFacts>; tree: Fact<TreeFacts> },
): Promise<Fact<FileTexts>> {
	const { repo, tree } = facts;
	if (!repo.ok) {
		return unavailable(repo.why, at(label, repo.source.url), reader.now);
	}
	const here = at(label, repo.value.htmlUrl);
	if (!tree.ok) return unavailable(tree.why, here, reader.now);
	const paths = docsFilesToRead(tree.value);
	if (paths.length === 0) return available({}, here, reader.now);
	const { owner, name, defaultBranch } = repo.value;
	return read(reader, here, () =>
		reader.github.getFileTexts(owner, name, defaultBranch, paths),
	);
}
