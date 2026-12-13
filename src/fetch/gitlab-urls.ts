/**
 * The addresses of the GitLab REST API calls shipshape makes (gitlab.com, anonymous). One place builds
 * them, so the client and the script that records fixtures ask for exactly the same strings.
 */

export const gitlabApi = "https://gitlab.com/api/v4";

/** The project's address in the API: its path, `group/subgroup/project`, as one encoded segment. */
function project(owner: string, repo: string): string {
	return `${gitlabApi}/projects/${encodeURIComponent(`${owner}/${repo}`)}`;
}

const enc = encodeURIComponent;

/** The project's web page, where a person can look at it. */
export const projectPage = (owner: string, repo: string): string =>
	`https://gitlab.com/${owner}/${repo}`;

export const projectUrl = (owner: string, repo: string): string =>
	`${project(owner, repo)}?license=true`;

/** A page of the files of a branch, every folder walked, 100 entries to a page. */
export const treeUrl = (
	owner: string,
	repo: string,
	ref: string,
	page: number,
): string =>
	`${project(owner, repo)}/repository/tree?ref=${enc(ref)}&recursive=true&per_page=100&page=${page}`;

/** The top folder alone: where a README is found by name. */
export const topTreeUrl = (owner: string, repo: string, ref: string): string =>
	`${project(owner, repo)}/repository/tree?ref=${enc(ref)}&per_page=100`;

/** A file of a repository as plain text. */
export const rawFileUrl = (
	owner: string,
	repo: string,
	ref: string,
	path: string,
): string =>
	`${project(owner, repo)}/repository/files/${enc(path)}/raw?ref=${enc(ref)}`;

export const languagesUrl = (owner: string, repo: string): string =>
	`${project(owner, repo)}/languages`;

/** A page of commits of the default branch, newest first, 100 to a page. */
export const commitsUrl = (owner: string, repo: string, page: number): string =>
	`${project(owner, repo)}/repository/commits?per_page=100&page=${page}`;

/** The files one commit changed (the first 100). */
export const commitDiffUrl = (
	owner: string,
	repo: string,
	sha: string,
): string =>
	`${project(owner, repo)}/repository/commits/${sha}/diff?per_page=100`;

/** The newest commit of `branch` made on or before `until` (an ISO time). */
export const commitBeforeUrl = (
	owner: string,
	repo: string,
	branch: string,
	until: string,
): string =>
	`${project(owner, repo)}/repository/commits?ref_name=${enc(branch)}&until=${enc(until)}&per_page=1`;

/** What changed from a commit to a branch: the commits and the files. */
export const compareUrl = (
	owner: string,
	repo: string,
	from: string,
	to: string,
): string =>
	`${project(owner, repo)}/repository/compare?from=${from}&to=${enc(to)}`;

export const releasesUrl = (owner: string, repo: string): string =>
	`${project(owner, repo)}/releases?per_page=100`;
