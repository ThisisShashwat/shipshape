import { digestCommits } from "../analyse/commits.ts";
import { treeRoles } from "../analyse/tree.ts";
import { commitThresholds, spreadDays } from "../catalogue/thresholds.ts";
import type { Evidence } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { counted } from "./text.ts";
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

const percent = (share: number) => `${Math.round(share * 100)}%`;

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

export const historyChecks: Record<string, Check> = {
	"HIST-MULTI": histMulti,
	"HIST-SPREAD": histSpread,
	"HIST-STORY": histStory,
};
