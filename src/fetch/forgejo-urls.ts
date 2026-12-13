/**
 * The addresses of the Forgejo REST API calls shipshape makes (codeberg.org, anonymous). One place
 * builds them, so the client and the script that records fixtures ask for exactly the same strings.
 */

export const forgejoApi = "https://codeberg.org/api/v1";

const enc = encodeURIComponent;
const encPath = (path: string): string => path.split("/").map(enc).join("/");

const repository = (owner: string, repo: string): string =>
	`${forgejoApi}/repos/${owner}/${repo}`;

/** The repository's web page, where a person can look at it. */
export const repoPage = (owner: string, repo: string): string =>
	`https://codeberg.org/${owner}/${repo}`;

export const repoUrl = (owner: string, repo: string): string =>
	repository(owner, repo);

/** A page of the files of a branch, every folder walked, up to 1,000 entries to a page. */
export const treeUrl = (
	owner: string,
	repo: string,
	ref: string,
	page: number,
): string =>
	`${repository(owner, repo)}/git/trees/${enc(ref)}?recursive=true&per_page=1000&page=${page}`;

/** The top folder alone: where a README is found by name. */
export const topTreeUrl = (owner: string, repo: string, ref: string): string =>
	`${repository(owner, repo)}/git/trees/${enc(ref)}?per_page=1000`;

/** A file of a repository as plain text. */
export const rawFileUrl = (
	owner: string,
	repo: string,
	ref: string,
	path: string,
): string => `${repository(owner, repo)}/raw/${encPath(path)}?ref=${enc(ref)}`;

export const languagesUrl = (owner: string, repo: string): string =>
	`${repository(owner, repo)}/languages`;

/** A page of commits of the default branch, newest first, 100 to a page, with no file lists. */
export const commitsUrl = (owner: string, repo: string, page: number): string =>
	`${repository(owner, repo)}/commits?limit=100&page=${page}&stat=false&verification=false&files=false`;

/** One commit as a unified diff: the only form that gives each file's line counts. */
export const commitDiffUrl = (
	owner: string,
	repo: string,
	sha: string,
): string => `${repository(owner, repo)}/git/commits/${sha}.diff`;

/** What changed from a commit to a branch: the commits, and the files by name and status. */
export const compareUrl = (
	owner: string,
	repo: string,
	base: string,
	head: string,
): string => `${repository(owner, repo)}/compare/${base}...${enc(head)}`;

export const releasesUrl = (owner: string, repo: string): string =>
	`${repository(owner, repo)}/releases?limit=100`;
