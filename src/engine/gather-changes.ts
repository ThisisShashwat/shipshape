import { changesProject } from "../analyse/changed-files.ts";
import { plentifulLimit, significantCommits } from "../catalogue/thresholds.ts";
import { endOfDay } from "../model/calendar-date.ts";
import type { Fact } from "../model/fact.ts";
import type {
	CommitChange,
	CommitChanges,
	CommitFacts,
	CommitSummary,
	RateLimit,
	RepoFacts,
	SinceFacts,
} from "../model/github.ts";
import { afterRepository, at, type Reader } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

type Open = (commit: CommitSummary) => Promise<Fact<CommitChange>>;

/** A host that states a limit, and a low one: GitHub without a token (60 an hour), GitLab (500). */
const isScarce = (limit: RateLimit | undefined): boolean =>
	limit !== undefined && limit.limit < plentifulLimit;

/**
 * Opens the commits newest first, in rounds: each round opens exactly as many as are still needed
 * for `enough` of them to change the project, all at once, so no round reads one that could not be
 * needed and the reading ends as soon as the rule is met. A commit that cannot be read ends it too
 * (the rate limit, say), and a history that never reaches `enough` is read to its last commit,
 * because a list of every commit is what the person needs to see.
 */
async function openUntilEnough(
	wanted: readonly CommitSummary[],
	open: Open,
): Promise<Fact<CommitChange>[]> {
	const { enough, smallEdit } = significantCommits;
	const facts: Fact<CommitChange>[] = [];
	let steps = 0;
	while (facts.length < wanted.length && steps < enough) {
		const round = wanted.slice(facts.length, facts.length + enough - steps);
		const opened = await Promise.all(round.map(open));
		facts.push(...opened);
		steps += opened.filter(
			(fact) => fact.ok && changesProject(fact.value.files, smallEdit),
		).length;
		if (opened.some((fact) => !fact.ok)) break;
	}
	return facts;
}

/**
 * The files of the newest commits: one request for each of the first `significantCommits.read` of
 * the commit list, under the shared limit on parallel reads. When the host's limit is scarce (no
 * token) they are opened only until the rule is met (`early` says so); otherwise all at once. Once
 * the rate limit is reached the rest are not asked, and the fact says how many were read and why
 * the others were not. When none could be read, the fact is the reason.
 */
export async function readChanges(
	reader: Reader,
	repo: Fact<RepoFacts>,
	commits: Fact<CommitFacts>,
): Promise<Fact<CommitChanges>> {
	const here = at(
		"Files of the newest commits",
		repo.ok ? `${repo.value.htmlUrl}/commits` : commits.source.url,
	);
	if (!commits.ok) return unavailable(commits.why, here, reader.now);
	const wanted = commits.value.recent.slice(0, significantCommits.read);
	const open: Open = (commit) =>
		afterRepository(reader, repo, "Files of a commit", (found) =>
			reader.host.getCommitChange(found.owner, found.name, commit),
		);
	const sparing = isScarce(reader.host.rateLimit());
	const facts = sparing
		? await openUntilEnough(wanted, open)
		: await Promise.all(wanted.map(open));
	const read = facts.flatMap((fact) => (fact.ok ? [fact.value] : []));
	const failed = facts.find((fact) => !fact.ok);
	if (failed && !failed.ok) {
		if (read.length === 0) return unavailable(failed.why, here, reader.now);
		return available(
			{ read, asked: wanted.length, stopped: failed.why },
			here,
			reader.now,
		);
	}
	const early = read.length < wanted.length;
	return available(
		{ read, asked: wanted.length, ...(early ? { early: true as const } : {}) },
		here,
		reader.now,
	);
}

/** The work since the end of the day an earlier submission was made: two requests. */
export function readSince(
	reader: Reader,
	repo: Fact<RepoFacts>,
	date: string,
): Promise<Fact<SinceFacts>> {
	return afterRepository(reader, repo, "Work since an earlier date", (found) =>
		reader.host.getChangesSince(
			found.owner,
			found.name,
			found.defaultBranch,
			endOfDay(date),
		),
	);
}
