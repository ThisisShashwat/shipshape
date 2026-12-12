import { toBase64 } from "../analyse/base64.ts";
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
 * A spreadsheet fetched as bytes, kept as base64 text for the check that reads it (the hardware
 * checks unpack it, a file of their own that a web app fetches only for hardware: the unpacking is
 * not part of the engine). A file that could not be fetched keeps its reason.
 */
function spreadsheetText(bytes: Fact<Uint8Array>): FileText {
	return bytes.ok
		? {
				ok: true,
				text: toBase64(bytes.value),
				truncated: false,
				encoding: "base64",
			}
		: { ok: false, why: bytes.why };
}

/**
 * Read the files the hardware rules look inside: the bill of materials, one KiCad schematic, and a
 * few source files when the repository has no firmware that is plainly firmware. They are chosen
 * from the tree and fetched from raw.githubusercontent.com, one request each, none against the API
 * limit. A spreadsheet is fetched as bytes and kept, under its own path, as base64 text.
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
	const { read: paths, spreadsheets } = hardwareFilesToRead(tree.value);
	if (paths.length === 0 && spreadsheets.length === 0) {
		return available({}, here, reader.now);
	}
	const { owner, name, defaultBranch } = repo.value;
	const [fetched, sheets] = await Promise.all([
		paths.length === 0
			? available({}, here, reader.now)
			: read(reader, here, () =>
					reader.github.getFileTexts(owner, name, defaultBranch, paths),
				),
		Promise.all(
			spreadsheets.map(
				async (path): Promise<[string, FileText]> => [
					path,
					spreadsheetText(
						await read(reader, here, () =>
							reader.github.getFileBytes(owner, name, defaultBranch, path),
						),
					),
				],
			),
		),
	]);
	return fetched.ok
		? { ...fetched, value: { ...fetched.value, ...Object.fromEntries(sheets) } }
		: fetched;
}
