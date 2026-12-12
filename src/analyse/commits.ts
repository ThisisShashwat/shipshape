import { rewriteGapDays } from "../catalogue/thresholds.ts";
import type { CommitFacts } from "../model/github.ts";

/** What the commit history shows, as numbers and dates a rule or a reader can check. */
export type CommitDigest = {
	count: number;
	/** The date (UTC, `2026-01-31`) of the oldest and of the newest commit read. */
	firstDay?: string;
	lastDay?: string;
	/** Different UTC days among the commits read: the newest 100 and the oldest one. */
	days: number;
	/** Of the newest commits read, how many have an author date and a committer date more than a day apart. */
	datesApart: number;
	/** How many commits that count was taken over. */
	commitsRead: number;
	/** Share of the final files that came in the first commit, from 0 to 1, when both numbers are known. */
	firstCommitShare?: number;
	/** Subjects of the newest ten commits, newest first. */
	subjects: string[];
};

const dayMs = 24 * 60 * 60 * 1000;
const subjectsShown = 10;

/** The UTC day of an ISO time, or undefined when it is not a time. */
function dayOf(iso: string): string | undefined {
	const time = new Date(iso);
	return Number.isNaN(time.getTime())
		? undefined
		: time.toISOString().slice(0, 10);
}

function apart(authored: string, committed: string): boolean {
	const gap = Math.abs(Date.parse(authored) - Date.parse(committed));
	return Number.isFinite(gap) && gap > rewriteGapDays * dayMs;
}

/**
 * Read the numbers out of a commit history. Dates are the authors' own and can be set to anything,
 * so they are evidence for a person to weigh, never proof. `finalFileCount` is the number of files
 * in the repository now, for the first-commit share.
 */
export function digestCommits(
	commits: CommitFacts,
	finalFileCount?: number,
): CommitDigest {
	const { recent, oldest } = commits;
	const read = oldest ? [...recent, oldest] : recent;
	const days = read
		.map((commit) => dayOf(commit.authoredAt))
		.filter((day): day is string => day !== undefined);
	const share =
		oldest?.filesChanged !== undefined &&
		finalFileCount !== undefined &&
		finalFileCount > 0
			? Math.min(1, oldest.filesChanged / finalFileCount)
			: undefined;
	const newest = recent[0];
	const first = oldest ?? recent.at(-1);
	const firstDay = first ? dayOf(first.authoredAt) : undefined;
	const lastDay = newest ? dayOf(newest.authoredAt) : undefined;
	return {
		count: commits.count,
		...(firstDay === undefined ? {} : { firstDay }),
		...(lastDay === undefined ? {} : { lastDay }),
		days: new Set(days).size,
		datesApart: recent.filter((commit) =>
			apart(commit.authoredAt, commit.committedAt),
		).length,
		commitsRead: recent.length,
		...(share === undefined ? {} : { firstCommitShare: share }),
		subjects: recent.slice(0, subjectsShown).map((commit) => commit.subject),
	};
}
