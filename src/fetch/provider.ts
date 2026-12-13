import type { Fact } from "../model/fact.ts";
import type {
	CommitChange,
	CommitFacts,
	CommitSummary,
	FileTexts,
	RateLimit,
	ReadmeText,
	ReleaseFacts,
	RepoFacts,
	SinceFacts,
	TreeFacts,
} from "../model/github.ts";

/**
 * What the engine asks of a code host: the repository, its files, history and releases, each as a
 * `Fact` (the value, or the reason it could not be read: nothing throws). Every host with a client
 * (GitHub, GitLab, Codeberg) answers in the same shapes, so no rule knows which host it reads.
 * `owner` is the account or group (on GitLab a path of subgroups) and `repo` the project's name.
 */
export type RepoProvider = {
	/** The rate limit of the latest window the responses carried, with the lowest count left in it; none for a host that sends none. */
	rateLimit(): RateLimit | undefined;
	getRepo(owner: string, repo: string): Promise<Fact<RepoFacts>>;
	/** The files of the branch `ref`, all of them as far as the host lists, with `truncated` when it cut the list. */
	getTree(owner: string, repo: string, ref: string): Promise<Fact<TreeFacts>>;
	/**
	 * The README of the default branch. `ref` is that branch when the caller knows it: a host that
	 * has no endpoint for the README (it reads the file by name) needs it, and looks it up without.
	 */
	getReadme(
		owner: string,
		repo: string,
		ref?: string,
	): Promise<Fact<ReadmeText>>;
	/** The size of each language: bytes, or a share where the host gives only that (the numbers are only compared with each other). */
	getLanguages(
		owner: string,
		repo: string,
	): Promise<Fact<Record<string, number>>>;
	/** The exact number of commits, the newest page, and the oldest commit with the number of files it touched. */
	getCommitFacts(owner: string, repo: string): Promise<Fact<CommitFacts>>;
	/** The files one commit changed, with their line counts. The commit is one of the list `getCommitFacts` gave, so a host need not read its message and dates again. */
	getCommitChange(
		owner: string,
		repo: string,
		commit: CommitSummary,
	): Promise<Fact<CommitChange>>;
	/** What changed on `branch` after `cut` (an ISO time): the commits and the first 100 files. */
	getChangesSince(
		owner: string,
		repo: string,
		branch: string,
		cut: string,
	): Promise<Fact<SinceFacts>>;
	getReleases(owner: string, repo: string): Promise<Fact<ReleaseFacts>>;
	/** The text of selected files, one request per file. */
	getFileTexts(
		owner: string,
		repo: string,
		ref: string,
		paths: string[],
	): Promise<Fact<FileTexts>>;
	/** One selected file as bytes (a spreadsheet, say). A file over the cap is `too-large`: half a zip is nothing. */
	getFileBytes(
		owner: string,
		repo: string,
		ref: string,
		path: string,
	): Promise<Fact<Uint8Array>>;
};
