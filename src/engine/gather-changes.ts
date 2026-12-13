import { significantCommits } from "../catalogue/thresholds.ts";
import { endOfDay } from "../model/calendar-date.ts";
import type { Fact } from "../model/fact.ts";
import type {
	CommitChanges,
	CommitFacts,
	RepoFacts,
	SinceFacts,
} from "../model/github.ts";
import { afterRepository, at, type Reader } from "./reader.ts";
import { available, unavailable } from "./unavailable.ts";

/**
 * The files of the newest commits: one request for each of the first `significantCommits.read` of
 * the commit list, under the shared limit on parallel reads. Once GitHub's rate limit is reached the
 * rest are not asked, and the fact says how many were read and why the others were not. When none
 * could be read, the fact is the reason.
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
	const facts = await Promise.all(
		wanted.map((commit) =>
			afterRepository(reader, repo, "Files of a commit", (found) =>
				reader.github.getCommitChange(found.owner, found.name, commit.sha),
			),
		),
	);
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
	return available({ read, asked: wanted.length }, here, reader.now);
}

/** The work since the end of the day an earlier submission was made: two requests. */
export function readSince(
	reader: Reader,
	repo: Fact<RepoFacts>,
	date: string,
): Promise<Fact<SinceFacts>> {
	return afterRepository(reader, repo, "Work since an earlier date", (found) =>
		reader.github.getChangesSince(
			found.owner,
			found.name,
			found.defaultBranch,
			endOfDay(date),
		),
	);
}
