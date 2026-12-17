import { changesProject, summariseChanged } from "../analyse/changed-files.ts";
import { digestCommits } from "../analyse/commits.ts";
import { treeRoles } from "../analyse/tree.ts";
import {
	commitThresholds,
	significantCommits,
	spreadDays,
} from "../catalogue/thresholds.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Evidence } from "../model/outcome.ts";
import { commitLine } from "./changes-text.ts";
import type { Check } from "./context.ts";
import { hostName } from "./host-name.ts";
import { counted, percent } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const noCommits = "The repository has no commits.";

const histMulti: Check = ({ facts }) => {
	const commits = gathered(facts.commits, "The commit history");
	if (!commits.ok) return unreadable("The commit history", commits);
	const digest = digestCommits(commits.value);
	const evidence: Evidence[] = [
		{
			label: "Commits",
			value: String(digest.count),
			url: commits.source.url,
			source: commits.source,
		},
		...(digest.firstDay
			? [{ label: "First commit", value: digest.firstDay }]
			: []),
		...(digest.lastDay
			? [{ label: "Latest commit", value: digest.lastDay }]
			: []),
	];
	const { count } = digest;
	if (count < commitThresholds.atLeast) {
		return {
			kind: "notMet",
			summary:
				count === 0
					? noCommits
					: "The repository has a single commit, so a reviewer cannot see how the project was built.",
			evidence,
		};
	}
	if (count < commitThresholds.several) {
		return {
			kind: "borderline",
			summary: `The repository has ${count} commits: a few, where ${commitThresholds.several} or more show the work step by step.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The repository has ${count} commits.`,
		evidence,
	};
};

const histSpread: Check = ({ facts }) => {
	const commits = gathered(facts.commits, "The commit history");
	if (!commits.ok) return unreadable("The commit history", commits);
	const digest = digestCommits(commits.value);
	if (digest.count === 0 || digest.firstDay === undefined) {
		return { kind: "notApplicable", summary: noCommits };
	}
	const evidence: Evidence[] = [
		{ label: "First commit", value: digest.firstDay },
		{ label: "Latest commit", value: digest.lastDay ?? digest.firstDay },
		{
			label: "Different days",
			value: String(digest.days),
			url: commits.source.url,
			source: commits.source,
		},
	];
	if (digest.days < spreadDays) {
		const all =
			digest.count === 1
				? "The only commit was"
				: `All ${digest.count} commits were`;
		return {
			kind: "notMet",
			summary: `${all} made on one day (${digest.firstDay}).`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The commits were made on ${digest.days} different days, from ${digest.firstDay} to ${digest.lastDay ?? digest.firstDay}.`,
		evidence,
	};
};

const histStory: Check = ({ facts }) => {
	const commits = gathered(facts.commits, "The commit history");
	if (!commits.ok) return unreadable("The commit history", commits);
	const tree = gathered(facts.tree, "The list of files");
	const finalFiles = tree.ok ? treeRoles(tree.value).fileCount : undefined;
	const digest = digestCommits(commits.value, finalFiles);
	if (digest.count === 0) {
		return { kind: "notApplicable", summary: noCommits };
	}
	const share =
		digest.firstCommitShare !== undefined
			? `${percent(digest.firstCommitShare)} of the ${finalFiles} files in the repository now were in the first commit`
			: "not known (the first commit's files or the file list could not be read)";
	const evidence: Evidence[] = [
		{
			label: "Commit count",
			value: String(digest.count),
			url: commits.source.url,
			source: commits.source,
		},
		{
			label: "Dates",
			value: `${digest.firstDay ?? "unknown"} to ${digest.lastDay ?? "unknown"}`,
		},
		{ label: "Distinct days", value: String(digest.days) },
		{ label: "First-commit share", value: share },
		{
			label: "Author and committer date differences",
			value:
				digest.datesApart === 0
					? "none"
					: `${digest.datesApart} of the newest ${digest.commitsRead} commits have the two dates more than a day apart`,
		},
		{ label: "The last ten subjects", value: digest.subjects.join("\n") },
	];
	return {
		kind: "needsPerson",
		summary: `${counted(digest.count, "commit")} on ${counted(digest.days, "day")}. Does the history show the project being built step by step?`,
		evidence,
	};
};

const histSignificant: Check = ({ facts }) => {
	const changes = gathered(facts.changes, "The files of the newest commits");
	if (!changes.ok)
		return unreadable("The files of the newest commits", changes);
	const { read, asked, stopped, early } = changes.value;
	if (asked === 0) return { kind: "notApplicable", summary: noCommits };
	const { enough, smallEdit } = significantCommits;
	const steps = read.filter((commit) =>
		changesProject(commit.files, smallEdit),
	);
	const papers = read.filter(
		(commit) =>
			commit.files.length > 0 && summariseChanged(commit.files).project === 0,
	);
	const small = read.filter(
		(commit) =>
			summariseChanged(commit.files).project > 0 &&
			!changesProject(commit.files, smallEdit),
	);
	const token =
		hostName(facts) === "GitHub" ? `; a GitHub token opens all ${asked}` : "";
	const opened = stopped
		? `${read.length} of the newest ${asked} (the rest were not read: ${whyText(stopped)})`
		: early
			? `the newest ${read.length}, as many as it took to find ${enough} that change the project (the other ${asked - read.length} of the newest ${asked} were not opened, to save requests${token})`
			: `the newest ${read.length}`;
	const evidence: Evidence[] = [
		{
			label: "Commits opened",
			value: opened,
			url: changes.source.url,
			source: changes.source,
		},
		{
			label: "Commits that change the project",
			value: `${steps.length} (each changes at least ${counted(smallEdit, "line")} of the project's own files)`,
		},
		{
			label: "Commits of only README, documentation, pictures or lockfiles",
			value: String(papers.length),
		},
		{
			label: "Small edits to the project's files",
			value: String(small.length),
		},
		{ label: "Each commit", value: read.map(commitLine).join("\n") },
	];
	const of = `${steps.length} of the newest ${read.length} commits`;
	if (steps.length >= enough) {
		return {
			kind: "met",
			summary: `${of} change the project (at least ${counted(smallEdit, "line")} of its own files each).`,
			evidence,
		};
	}
	if (stopped) {
		return {
			kind: "unavailable",
			why: stopped,
			summary: `Only ${read.length} of the newest ${asked} commits could be opened (${whyText(stopped)}), and ${steps.length} of them change the project: not enough to decide.`,
			evidence,
		};
	}
	// Every commit that was opened changes the project: there are no others to say anything about, the history is short.
	const short = steps.length === read.length;
	return {
		kind: "borderline",
		summary: short
			? `The history has only ${counted(read.length, "commit")}; ${enough} or more that change the project are needed.`
			: `Only ${of} change the project; the others change only README, documentation, pictures or lockfiles, or are small edits.`,
		evidence,
	};
};

export const historyChecks: Record<string, Check> = {
	"HIST-MULTI": histMulti,
	"HIST-SPREAD": histSpread,
	"HIST-STORY": histStory,
	"HIST-SIGNIFICANT": histSignificant,
};
