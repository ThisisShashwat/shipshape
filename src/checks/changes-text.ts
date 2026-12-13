import {
	type ChangedSummary,
	changesProject,
	summariseChanged,
} from "../analyse/changed-files.ts";
import { significantCommits } from "../catalogue/thresholds.ts";
import type { ChangedFile, CommitChange, SinceFacts } from "../model/github.ts";
import { counted } from "./text.ts";

const day = (iso: string): string => iso.slice(0, 10);

/** The kinds of file a change touched besides the project's own, as a phrase: `documentation and pictures`. */
function otherKinds(summary: ChangedSummary): string {
	const kinds = [
		...(summary.documentation > 0 ? ["README or documentation"] : []),
		...(summary.pictures > 0 ? ["pictures"] : []),
		...(summary.lockfiles > 0 ? ["lockfiles"] : []),
	];
	return kinds.length === 0 ? "no files" : kinds.join(" and ");
}

/**
 * What a run of changed files holds, in words: `4 files of the project (120 lines), and README or
 * documentation`; for files with none of the project's own, `only README or documentation`.
 */
export function filesText(summary: ChangedSummary, lines = true): string {
	if (summary.project === 0) return `only ${otherKinds(summary)}`;
	const own = `${counted(summary.project, "file")} of the project${lines ? ` (${counted(summary.projectLines, "line")})` : ""}`;
	const rest = summary.files - summary.project;
	return rest === 0 ? own : `${own}, and ${otherKinds(summary)}`;
}

/** One line for a commit: its short hash, its message, and what it changed. */
export function commitLine(change: CommitChange): string {
	const summary = summariseChanged(change.files);
	if (summary.files === 0) {
		return `${change.sha.slice(0, 7)} ${change.subject}: no files listed`;
	}
	const small =
		summary.project > 0 &&
		!changesProject(change.files, significantCommits.smallEdit)
			? ", a small edit"
			: "";
	return `${change.sha.slice(0, 7)} ${change.subject}: ${filesText(summary)}${small}`;
}

/** The commits after an earlier date, as a phrase for a result. */
export function sinceCommitsText(since: SinceFacts, date: string): string {
	if (since.noEarlierCommit) {
		return `the repository has no commit on or before ${date}, so every commit is newer`;
	}
	if (since.commits === 0) {
		return `none: no commit was made after ${date}, so the project has not changed since`;
	}
	const span =
		since.firstAt && since.lastAt
			? `, from ${day(since.firstAt)} to ${day(since.lastAt)}`
			: since.firstAt
				? `, the first on ${day(since.firstAt)}`
				: "";
	return `${counted(since.commits, "commit")} after ${date}${span}`;
}

/** The files changed after an earlier date, as a phrase for a result. */
export function sinceFilesText(since: SinceFacts, host = "GitHub"): string {
	if (since.noEarlierCommit) {
		return "not compared: there was no earlier commit to compare with";
	}
	const summary = summariseChanged(since.files);
	if (summary.files === 0) return "none";
	const known = since.linesKnown !== false;
	const lines = known
		? ` (${summary.additions} lines added, ${summary.deletions} removed)`
		: "";
	const cut = since.filesTruncated
		? ` (${host} lists the first ${since.files.length} files)`
		: "";
	return `${counted(summary.files, "file")}${lines}: ${filesText(summary, known)}${cut}`;
}

/** The work since an earlier date in one sentence, for the summary of a result. */
export function sinceHeadline(since: SinceFacts, date: string): string {
	if (since.noEarlierCommit) {
		return `the repository has no commit on or before ${date}, so every commit is newer.`;
	}
	if (since.commits === 0) return `no commit was made after ${date}.`;
	const summary = summariseChanged(since.files);
	const commits = counted(since.commits, "commit");
	if (summary.files === 0)
		return `${commits}, with no files listed as changed.`;
	const files = counted(summary.files, "file");
	return summary.project === 0
		? `${commits} changed ${files}, only README, documentation, pictures or lockfiles.`
		: `${commits} changed ${files}, ${summary.project} of them of the project.`;
}

const filesListed = 12;

/** The changed files with the most changed lines first, one per line, so a reviewer sees where the work went. */
export function changedFilesText(
	files: readonly ChangedFile[],
	linesKnown = true,
): string {
	if (files.length === 0) return "none";
	const sorted = [...files].sort(
		(a, b) => b.additions + b.deletions - (a.additions + a.deletions),
	);
	const lines = sorted
		.slice(0, filesListed)
		.map((file) =>
			linesKnown
				? `${file.path} (+${file.additions} -${file.deletions})`
				: file.path,
		);
	const more = files.length - lines.length;
	return more > 0 ? `${lines.join("\n")}\nand ${more} more` : lines.join("\n");
}
