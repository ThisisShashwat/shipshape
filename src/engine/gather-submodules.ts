import { parseGitmodules } from "../analyse/gitmodules.ts";
import { treeRoles } from "../analyse/tree.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import { submodulesChecked } from "../catalogue/thresholds.ts";
import type { Fact } from "../model/fact.ts";
import type { RepoFacts, Submodule, TreeFacts } from "../model/github.ts";
import { afterRepository, at, type Reader, read } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

const gitmodules = ".gitmodules";

/** The repository a submodule's address names, when it is on GitHub: read as an anonymous visitor would. */
function submoduleRepo(
	reader: Reader,
	url: string,
): Promise<Fact<RepoFacts>> | undefined {
	const parsed = parseCodeUrl(url);
	if (!parsed.ok || parsed.value.provider !== "github") return undefined;
	const { owner, name } = parsed.value;
	return read(reader, at("Submodule repository", parsed.value.url), () =>
		reader.github.getRepo(owner, name),
	);
}

/**
 * The git submodules of a repository: the folders the tree marks as submodules, the address
 * `.gitmodules` gives each, and whether each one on GitHub is a public repository. Nothing is read
 * when the repository has no submodule. Only the first few are looked up (one request each).
 */
export async function readSubmodules(
	reader: Reader,
	repo: Fact<RepoFacts>,
	tree: Fact<TreeFacts>,
): Promise<Fact<Submodule[]>> {
	if (!tree.ok) {
		return unavailable(
			tree.why,
			at("Git submodules", tree.source.url),
			reader.now,
		);
	}
	const paths = treeRoles(tree.value).submodules;
	const here = at(
		"Git submodules",
		repo.ok ? repo.value.htmlUrl : tree.source.url,
	);
	if (paths.length === 0) return available([], here, reader.now);
	const file = await afterRepository(reader, repo, "Selected files", (found) =>
		reader.github.getFileTexts(found.owner, found.name, found.defaultBranch, [
			gitmodules,
		]),
	);
	if (!file.ok) return unavailable(file.why, here, reader.now);
	const text = file.value[gitmodules];
	if (text && !text.ok && text.why.reason !== "not-found") {
		return unavailable(text.why, here, reader.now);
	}
	const entries = text?.ok ? parseGitmodules(text.text) : [];
	const submodules = await Promise.all(
		paths.map(async (path, position): Promise<Submodule> => {
			const url = entries.find((entry) => entry.path === path)?.url;
			if (url === undefined) return { path };
			const found =
				position < submodulesChecked ? submoduleRepo(reader, url) : undefined;
			return found ? { path, url, repo: await found } : { path, url };
		}),
	);
	return available(submodules, here, reader.now);
}
