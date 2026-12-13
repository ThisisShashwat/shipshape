import {
	entryFilesToRead,
	pyprojectTexts,
	reexportedFilesToRead,
} from "../analyse/exports.ts";
import { pythonModuleName } from "../analyse/python-module.ts";
import type { Fact } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import { at, type Reader, read } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

const label = "Library entry files";

/** The TOML parser is a file fetched the first time a project with a `pyproject.toml` needs it. */
const toml = onceLoaded(() => import("../analyse/toml.ts"));

/** The package name a project's `pyproject.toml` gives, if it has one: the TOML parser is only fetched for a project that does. */
async function pythonModuleOf(files: FileTexts): Promise<string | undefined> {
	const texts = pyprojectTexts(files);
	if (texts.length === 0) return undefined;
	return pythonModuleName((await toml.load()).parseToml, texts);
}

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
			reader.host.getFileTexts(owner, name, defaultBranch, paths),
		);
	const manifests = files.ok ? files.value : {};
	const first = await fetch(
		entryFilesToRead(manifests, tree.value, await pythonModuleOf(manifests)),
	);
	if (!first.ok) return first;
	const more = reexportedFilesToRead(first.value, tree.value);
	if (more.length === 0) return first;
	const second = await fetch(more);
	return second.ok
		? { ...first, value: { ...first.value, ...second.value } }
		: first;
}
