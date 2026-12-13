import type { Fact, Why } from "./fact.ts";

/** What the GitHub client reads about a repository, as the rules need it. One type per fact. */

/** The state of GitHub's rate limit, as of the last response that carried it. */
export type RateLimit = {
	limit: number;
	remaining: number;
	/** When the limit resets, an ISO time. */
	resetAt: string;
	/** The host the limit is of, when it is not GitHub: `GitLab`. */
	service?: string;
};

export type RepoFacts = {
	/** The name as GitHub spells it, `owner/name`. */
	fullName: string;
	owner: string;
	name: string;
	private: boolean;
	archived: boolean;
	disabled: boolean;
	/** Set for a fork: `owner/name` of the repository it was forked from. */
	forkOf?: string;
	isTemplate: boolean;
	/** Set when the repository was made from a template: `owner/name` of the template. */
	templateOf?: string;
	defaultBranch: string;
	/** The SPDX id GitHub detected, if any. */
	license?: string;
	sizeKb: number;
	description?: string;
	homepage?: string;
	topics: string[];
	hasPages: boolean;
	/** The main language GitHub names. */
	language?: string;
	createdAt: string;
	pushedAt: string;
	stars: number;
	htmlUrl: string;
	/** Set when the link named another address and GitHub redirected: what was asked for, `owner/name`. */
	movedFrom?: string;
};

export type TreeEntry = {
	path: string;
	/** `blob` is a file, `tree` a folder, `commit` a git submodule. */
	type: "blob" | "tree" | "commit";
	/** Bytes, for a file. */
	size?: number;
};

export type TreeFacts = {
	entries: TreeEntry[];
	/** GitHub cut the list (more than 100,000 entries or 7 MB): some files are missing from `entries`. */
	truncated: boolean;
	/** The repository has no commits, so it has no tree. */
	empty: boolean;
};

export type ReadmeText = {
	text: string;
	/** The text was cut at the size cap. */
	truncated: boolean;
};

export type CommitSummary = {
	sha: string;
	/** ISO times. Both can be set freely by whoever makes the commit: evidence, never proof. */
	authoredAt: string;
	committedAt: string;
	/** The first line of the message. */
	subject: string;
};

export type CommitFacts = {
	/** The exact number of commits. 0 for an empty repository. */
	count: number;
	/** Up to 100, newest first. */
	recent: CommitSummary[];
	/** The oldest commit. Absent for an empty repository. */
	oldest?: CommitSummary & {
		/** Files the commit touched, when its detail could be read (at most 300 are listed). */
		filesChanged?: number;
		/** Why the detail could not be read, when `filesChanged` is missing. */
		detailUnavailable?: Why;
	};
};

/** One file that a commit, or a run of commits, changed. A binary file has no line counts: both are 0. */
export type ChangedFile = {
	path: string;
	additions: number;
	deletions: number;
};

/** What one commit changed. */
export type CommitChange = {
	sha: string;
	/** An ISO time, the author's own. */
	authoredAt: string;
	subject: string;
	/** The files the detail lists: GitHub lists at most 300. */
	files: ChangedFile[];
};

/**
 * The files of the newest commits, one request each (`changes`). It holds the commits that were read
 * and says how many were asked for, so a result can say "read 6 of the newest 10" when the rate
 * limit stopped the rest, or when they were left unopened on purpose.
 */
export type CommitChanges = {
	/** Newest first. */
	read: CommitChange[];
	/** How many commits were meant to be read: the number of commits there are, up to the cap. */
	asked: number;
	/** Why the commits after `read` were not read. Absent when every one was. */
	stopped?: Why;
	/**
	 * Set when the host's limit is scarce and the commits after `read` were left unopened because
	 * enough of the ones read already changed the project: nothing failed, the rule is decided.
	 */
	early?: true;
};

/**
 * The work since an earlier date (`since`): the commits made after it and the files they changed, from
 * GitHub's comparison of the last commit on or before that date with the default branch.
 */
export type SinceFacts = {
	/** The moment the earlier submission ends, an ISO time (the end of the day the person gave, UTC). */
	cut: string;
	/** The repository has no commit on or before the cut: all of it is later. */
	noEarlierCommit: boolean;
	/** Commits after the cut, as GitHub counts them. */
	commits: number;
	/** The author date of the oldest commit after the cut, and of the newest when GitHub listed every one. */
	firstAt?: string;
	lastAt?: string;
	/** The first lines of the messages of the first commits GitHub listed, oldest first, at most ten. */
	subjects: string[];
	/** The files that differ between the cut and now: the first 100 GitHub lists. */
	files: ChangedFile[];
	/** There are more changed files than `files` holds. */
	filesTruncated: boolean;
	/** False when the host lists the changed files without their line counts (Codeberg): the counts are 0 and none is shown. */
	linesKnown?: false;
};

export type ReleaseAsset = {
	name: string;
	size: number;
	contentType: string;
	downloads: number;
};

export type ReleaseSummary = {
	tag: string;
	name?: string;
	draft: boolean;
	prerelease: boolean;
	publishedAt?: string;
	/** Files uploaded to the release. GitHub's automatic source archives are not here. */
	assets: ReleaseAsset[];
};

export type ReleaseFacts = {
	/** Newest first. */
	releases: ReleaseSummary[];
	/** There are more than the 100 read. */
	truncated: boolean;
};

export type PullFacts = {
	number: number;
	title: string;
	/** The description, as written. */
	body: string;
	state: "open" | "closed";
	merged: boolean;
	draft: boolean;
	/** `owner/name` of the repository the pull request is against. */
	baseRepo: string;
	changedFiles: number;
	commits: number;
	htmlUrl: string;
};

export type PullFiles = {
	/** Paths of the changed files: the first 100. */
	paths: string[];
	truncated: boolean;
};

/** One git submodule: a folder that holds a commit of another repository, named in `.gitmodules`. */
export type Submodule = {
	/** Where it sits in the repository. */
	path: string;
	/** The address `.gitmodules` gives for this path. Absent when the file does not list it, or is missing. */
	url?: string;
	/**
	 * For an address on GitHub: the repository as an anonymous visitor sees it, or why it could not
	 * be read (`not-found` means private or missing). Absent for another host, and for the submodules
	 * beyond the few that are checked.
	 */
	repo?: Fact<RepoFacts>;
};

export type FileText =
	| {
			ok: true;
			text: string;
			truncated: boolean;
			/** `base64` when the file is not text (a spreadsheet) and `text` holds its bytes, for the check that reads it. */
			encoding?: "base64";
	  }
	| { ok: false; why: Why };

/** The text of selected files, by path. A file that could not be read says why. */
export type FileTexts = Record<string, FileText>;
