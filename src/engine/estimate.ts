import { classifyUrl } from "../analyse/classify.ts";
import { rules } from "../catalogue/index.ts";
import type { FactKey } from "../model/fact.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";

/** How many requests a check of one project makes: an upper bound, split by the host that counts them. */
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

/**
 * The requests a check will make for a submission of the given types, with `fileCount` files to
 * read after the tree. Releases are read for the types whose own rules use them, or when the
 * Playable URL is a releases link; the pull request for a contribution.
 */
export function estimateRequests(
	submission: Submission,
	types: readonly ProjectType[],
	fileCount = 0,
): RequestEstimate {
	const wantsReleases =
		types.some((type) => releaseTypes.has(type)) ||
		classifyUrl(submission.playableUrl).kind === "release";
	const wantsPull = types.some((type) => pullTypes.has(type));
	const api =
		projectRequests +
		(wantsReleases ? releaseRequests : 0) +
		(wantsPull ? pullRequests : 0);
	return { api, files: fileCount, total: api + fileCount };
}
