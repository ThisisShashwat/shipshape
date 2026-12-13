/**
 * The addresses of the GitHub REST API calls shipshape makes. One place builds them, so the GitHub
 * client and the script that records fixtures ask for exactly the same strings, and a recorded
 * fixture is found by the same address the client uses.
 */

export const githubApi = "https://api.github.com";

export function repoUrl(owner: string, repo: string): string {
	return `${githubApi}/repos/${owner}/${repo}`;
}

/** The whole tree of a branch, tag or commit, with every path. */
/** The list of every file of a branch; `topOnly` asks for the top folder alone, which is small whatever the repository holds. */
export function treeUrl(
	owner: string,
	repo: string,
	ref: string,
	topOnly = false,
): string {
	const base = `${repoUrl(owner, repo)}/git/trees/${encodeURIComponent(ref)}`;
	return topOnly ? base : `${base}?recursive=1`;
}

export function readmeUrl(owner: string, repo: string): string {
	return `${repoUrl(owner, repo)}/readme`;
}

export function languagesUrl(owner: string, repo: string): string {
	return `${repoUrl(owner, repo)}/languages`;
}

/** A page of commits, newest first, 100 to a page. Page 1 is asked for without a page number. */
export function commitsUrl(owner: string, repo: string, page = 1): string {
	const base = `${repoUrl(owner, repo)}/commits?per_page=100`;
	return page === 1 ? base : `${base}&page=${page}`;
}

export function commitUrl(owner: string, repo: string, sha: string): string {
	return `${repoUrl(owner, repo)}/commits/${sha}`;
}

/** The newest commit made on or before `until` (an ISO time): the point an earlier submission stood at. */
export function commitBeforeUrl(
	owner: string,
	repo: string,
	until: string,
): string {
	return `${repoUrl(owner, repo)}/commits?until=${encodeURIComponent(until)}&per_page=1`;
}

/** What changed from `base` (a commit) to `head` (a branch): the commits, and the first 100 files. */
export function compareUrl(
	owner: string,
	repo: string,
	base: string,
	head: string,
): string {
	return `${repoUrl(owner, repo)}/compare/${base}...${encodeURIComponent(head)}?per_page=100`;
}

export function releasesUrl(owner: string, repo: string): string {
	return `${repoUrl(owner, repo)}/releases?per_page=100`;
}

const githubRaw = "https://raw.githubusercontent.com";

/**
 * A file of a repository as plain text, from raw.githubusercontent.com: it does not count against
 * the API rate limit, it is readable from a browser, and it needs no token for a public repository.
 */
export function rawUrl(
	owner: string,
	repo: string,
	ref: string,
	path: string,
): string {
	const encode = (text: string) =>
		text.split("/").map(encodeURIComponent).join("/");
	return `${githubRaw}/${owner}/${repo}/${encode(ref)}/${encode(path)}`;
}

export function pullUrl(owner: string, repo: string, number: number): string {
	return `${repoUrl(owner, repo)}/pulls/${number}`;
}

export function pullFilesUrl(
	owner: string,
	repo: string,
	number: number,
): string {
	return `${pullUrl(owner, repo, number)}/files?per_page=100`;
}
