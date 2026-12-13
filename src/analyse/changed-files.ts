import type { ChangedFile } from "../model/github.ts";

/**
 * What kind of file a changed path is, for the two questions a reviewer asks of a history: did this
 * commit change the project, or only its README, documentation or pictures; and what did the work
 * since an earlier submission touch. The sort is by the path alone, never by what a file holds.
 */
export type ChangedKind = "documentation" | "picture" | "lockfile" | "project";

const pictureExtensions = new Set([
	"png",
	"jpg",
	"jpeg",
	"gif",
	"svg",
	"webp",
	"ico",
	"bmp",
	"avif",
]);
const documentExtensions = new Set(["md", "markdown", "rst", "adoc"]);
/** Files that name a project's papers, whatever their extension: `README`, `LICENSE.txt`, `CHANGELOG`. */
const documentNames =
	/^(readme|licen[sc]e|copying|notice|changelog|changes|contributing|authors|code_of_conduct|security)(\.|$)/;
/** `LICENSE-MIT`, `LICENSE_APACHE`, `LICENSE-LatinModern.txt`: a license that has a name of its own, never a module called `license_check.py`. */
const namedLicense =
	/^(licen[sc]e|copying)[-_][\w-]+(\.(txt|md|markdown|rst))?$/;
const documentFolders = new Set(["docs", "doc", "documentation"]);
const lockfiles = new Set([
	"package-lock.json",
	"npm-shrinkwrap.json",
	"yarn.lock",
	"pnpm-lock.yaml",
	"bun.lock",
	"bun.lockb",
	"cargo.lock",
	"poetry.lock",
	"uv.lock",
	"pipfile.lock",
	"gemfile.lock",
	"composer.lock",
	"go.sum",
	"pubspec.lock",
	"package.resolved",
]);

const extensionOf = (name: string): string => {
	const dot = name.lastIndexOf(".");
	return dot < 0 ? "" : name.slice(dot + 1);
};

export function changedKind(path: string): ChangedKind {
	const parts = path.toLowerCase().split("/");
	const name = parts.at(-1) ?? "";
	const extension = extensionOf(name);
	if (pictureExtensions.has(extension)) return "picture";
	if (lockfiles.has(name)) return "lockfile";
	if (
		documentExtensions.has(extension) ||
		documentNames.test(name) ||
		namedLicense.test(name) ||
		documentFolders.has(parts[0] ?? "")
	) {
		return "documentation";
	}
	return "project";
}

/** What a set of changed files holds: how many of each kind, and the lines added and removed. */
export type ChangedSummary = {
	files: number;
	project: number;
	documentation: number;
	pictures: number;
	lockfiles: number;
	additions: number;
	deletions: number;
	/** Lines added and removed in the files of the project itself. */
	projectLines: number;
};

export function summariseChanged(
	files: readonly ChangedFile[],
): ChangedSummary {
	const summary: ChangedSummary = {
		files: files.length,
		project: 0,
		documentation: 0,
		pictures: 0,
		lockfiles: 0,
		additions: 0,
		deletions: 0,
		projectLines: 0,
	};
	for (const file of files) {
		const lines = file.additions + file.deletions;
		summary.additions += file.additions;
		summary.deletions += file.deletions;
		const kind = changedKind(file.path);
		if (kind === "project") {
			summary.project += 1;
			summary.projectLines += lines;
		} else if (kind === "documentation") summary.documentation += 1;
		else if (kind === "picture") summary.pictures += 1;
		else summary.lockfiles += 1;
	}
	return summary;
}

/**
 * A commit changes the project when it touches a file of the project itself and changes at least
 * `minLines` lines in them (a one-line fix is a real edit, but not a step in building it). A file
 * with no line count at all is a binary one (a model, a font): it is a change whatever its size.
 */
export function changesProject(
	files: readonly ChangedFile[],
	minLines: number,
): boolean {
	const own = files.filter((file) => changedKind(file.path) === "project");
	const lines = own.reduce(
		(sum, file) => sum + file.additions + file.deletions,
		0,
	);
	return (
		own.length > 0 &&
		(lines >= minLines ||
			own.some((file) => file.additions + file.deletions === 0))
	);
}
