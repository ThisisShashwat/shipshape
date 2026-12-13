import { classifyUrl } from "../analyse/classify.ts";
import { rules } from "../catalogue/index.ts";
import {
	significantCommits,
	submodulesChecked,
} from "../catalogue/thresholds.ts";
import { isCalendarDate } from "../model/calendar-date.ts";
import type { FactKey } from "../model/fact.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import { neededFacts } from "./plan.ts";

/**
 * How many requests a check of one project makes: an upper bound, split by the host that counts them.
 * The reads of the Playable URL's own site (the probe, and the page when a rule wants it) are not
 * GitHub's, use none of its quota, and are not counted here.
 */
export type RequestEstimate = {
	/** Requests to api.github.com: the ones that count against the rate limit. */
	api: number;
	/** Files read from raw.githubusercontent.com: one each, none against the API limit. */
	files: number;
	total: number;
};

/**
 * The repository, its tree, README, languages, the first page of commits, the last page of commits
 * (it holds the oldest commit and gives the exact count) and the oldest commit's detail. A
 * repository with up to 100 commits has no separate last page, so it takes one request less.
 */
const projectRequests = 7;
const releaseRequests = 1;
/** The pull request and its list of changed files. */
const pullRequests = 2;
/** The commit before an earlier submission's date, and its comparison with the branch. */
const sinceRequests = 2;

/** The project types that a rule written for those types alone needs `fact` for. */
function typesNeeding(fact: FactKey): ReadonlySet<ProjectType> {
	const listed = rules.flatMap((rule) =>
		rule.needs.includes(fact) && typeof rule.appliesTo !== "string"
			? rule.appliesTo
			: [],
	);
	return new Set(listed);
}

const releaseTypes = typesNeeding("releases");
const pullTypes = typesNeeding("pull");

/** The reads that depend on the project's type or the submission, beyond the ones every project gets. */
export type ExtraReads = {
	releases: boolean;
	pull: boolean;
	/** The files of the newest commits: for the types whose rules look at them. */
	changes: boolean;
	/** The work since an earlier submission, when the person gave its date. */
	since: boolean;
};

/**
 * Releases are read for the types whose own rules use them, or when the Playable URL is a releases
 * link; the pull request for a contribution; the work since an earlier date when there is a date.
 * The catalogue's `needs` alone would ask for releases on nearly every project, so this is the one
 * place that decides it, for the estimate and for gather.
 */
export function extraReads(
	submission: Submission,
	types: readonly ProjectType[],
): ExtraReads {
	return {
		releases:
			types.some((type) => releaseTypes.has(type)) ||
			classifyUrl(submission.playableUrl).kind === "release",
		pull: types.some((type) => pullTypes.has(type)),
		changes: neededFacts(types).has("changes"),
		since:
			submission.previousSubmissionDate !== undefined &&
			isCalendarDate(submission.previousSubmissionDate),
	};
}

/**
 * The requests a check will make for a submission of the given types, with `fileCount` files to
 * read after the tree. When the repository has `submoduleCount` git submodules, `.gitmodules` is one
 * more file and the first few submodules are looked up with one API request each.
 */
export function estimateRequests(
	submission: Submission,
	types: readonly ProjectType[],
	fileCount = 0,
	submoduleCount = 0,
): RequestEstimate {
	const reads = extraReads(submission, types);
	// A queue plans before the types are known: such a project is taken to be an ordinary one, whose
	// newest commits are opened (a contribution, which is not, is the rare case).
	const changes = types.length === 0 || reads.changes;
	const api =
		projectRequests +
		(reads.releases ? releaseRequests : 0) +
		(reads.pull ? pullRequests : 0) +
		(changes ? significantCommits.read : 0) +
		(reads.since ? sinceRequests : 0) +
		Math.min(submoduleCount, submodulesChecked);
	const files = fileCount + (submoduleCount > 0 ? 1 : 0);
	return { api, files, total: api + files };
}
