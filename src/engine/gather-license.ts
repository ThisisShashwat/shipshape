import { treeRoles } from "../analyse/tree.ts";
import type { Fact } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { at, type Reader, read } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

const label = "License file";

/**
 * Read the text of the repository's license file, but only when GitHub could not name the license:
 * a named license needs no reading. The file is chosen from the tree and fetched from
 * raw.githubusercontent.com, one request, none against the API limit. With nothing to read the fact
 * is an empty set of files and no request is made.
 */
export async function readLicenseFile(
	reader: Reader,
	facts: { repo: Fact<RepoFacts>; tree: Fact<TreeFacts> },
): Promise<Fact<FileTexts>> {
	const { repo, tree } = facts;
	if (!repo.ok) {
		return unavailable(repo.why, at(label, repo.source.url), reader.now);
	}
	const here = at(label, repo.value.htmlUrl);
	if (!tree.ok) return unavailable(tree.why, here, reader.now);
	const file =
		repo.value.license === undefined
			? treeRoles(tree.value).roles.license?.[0]
			: undefined;
	if (file === undefined) return available({}, here, reader.now);
	const { owner, name, defaultBranch } = repo.value;
	return read(reader, here, () =>
		reader.github.getFileTexts(owner, name, defaultBranch, [file]),
	);
}
