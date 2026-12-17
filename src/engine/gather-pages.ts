import { pagesToRead } from "../analyse/pages.ts";
import type { Fact } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { at, type Reader, read } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

const label = "HTML pages";

/**
 * Read the first few HTML pages of the repository, chosen from the tree (the ones nearest the top
 * first), for a program's rule about what a page holds. They are fetched from the host's raw files,
 * one request each, none against the API limit. A repository with no page reads nothing.
 */
export async function readPages(
	reader: Reader,
	facts: { repo: Fact<RepoFacts>; tree: Fact<TreeFacts> },
): Promise<Fact<FileTexts>> {
	const { repo, tree } = facts;
	if (!repo.ok) {
		return unavailable(repo.why, at(label, repo.source.url), reader.now);
	}
	const here = at(label, repo.value.htmlUrl);
	if (!tree.ok) return unavailable(tree.why, here, reader.now);
	const { read: paths } = pagesToRead(tree.value);
	if (paths.length === 0) return available({}, here, reader.now);
	const { owner, name, defaultBranch } = repo.value;
	return read(reader, here, () =>
		reader.host.getFileTexts(owner, name, defaultBranch, paths),
	);
}
