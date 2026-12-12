import { hardwareFilesToRead } from "../analyse/hardware-files.ts";
import type { Fact } from "../model/fact.ts";
import type {
	FileText,
	FileTexts,
	RepoFacts,
	TreeFacts,
} from "../model/github.ts";
import { at, type Reader, read } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

const label = "Hardware files";

/**
 * Read the files the hardware rules look inside: the bill of materials, one KiCad schematic, and a
 * few source files when the repository has no firmware that is plainly firmware. They are chosen
 * from the tree and fetched from raw.githubusercontent.com, one request each, none against the API
 * limit. A spreadsheet is named in the fact with the reason it is not read, and costs no request.
 */
export async function readHardwareFiles(
	reader: Reader,
	facts: { repo: Fact<RepoFacts>; tree: Fact<TreeFacts> },
): Promise<Fact<FileTexts>> {
	const { repo, tree } = facts;
	if (!repo.ok) {
		return unavailable(repo.why, at(label, repo.source.url), reader.now);
	}
	const here = at(label, repo.value.htmlUrl);
	if (!tree.ok) return unavailable(tree.why, here, reader.now);
	const { read: paths, unreadable } = hardwareFilesToRead(tree.value);
	const named: FileTexts = Object.fromEntries(
		Object.entries(unreadable).map(([path, detail]): [string, FileText] => [
			path,
			{ ok: false, why: { reason: "unreadable-format", detail } },
		]),
	);
	if (paths.length === 0) return available(named, here, reader.now);
	const { owner, name, defaultBranch } = repo.value;
	const fetched = await read(reader, here, () =>
		reader.github.getFileTexts(owner, name, defaultBranch, paths),
	);
	return fetched.ok
		? { ...fetched, value: { ...fetched.value, ...named } }
		: fetched;
}
