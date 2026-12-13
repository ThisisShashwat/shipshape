export type WebUrlProblem =
	| "empty"
	/** Looks like an address without `https://` in front. */
	| "missing-scheme"
	/** `javascript:`, `file:`, `mailto:`, `ftp:` and the like. */
	| "unsupported-scheme"
	| "not-a-url";

export type Failure<Problem extends string> = {
	ok: false;
	problem: Problem;
	/** What the person most likely meant, when that is clear. */
	suggestion?: string;
	/** A name for the report, such as the service a link belongs to. */
	detail?: string;
};

export type Parsed<Value, Problem extends string> =
	| { ok: true; value: Value }
	| Failure<Problem>;

export type CodeProvider =
	| "github"
	| "gitlab"
	| "bitbucket"
	| "codeberg"
	| "sourcehut"
	| "other";

/** The hosts shipshape reads a repository on, in the order a person knows them: each has a client that answers the questions the rules ask. */
export const readableProviders: readonly CodeProvider[] = [
	"github",
	"gitlab",
	"codeberg",
];

/** Something shipshape changed or assumed while reading a Code URL; the report says so. */
export type CodeUrlNote =
	| { kind: "http-upgraded" }
	| { kind: "path-cut"; removed: string }
	| { kind: "git-suffix-removed" }
	| { kind: "ssh-address" }
	/** The host is not a known code host, so it is taken to be a self-hosted one. */
	| { kind: "unknown-host" };

export type CodeRepo = {
	provider: CodeProvider;
	host: string;
	/** The account or group. On GitLab it can be a path of subgroups (`group/subgroup`). */
	owner: string;
	name: string;
	/** The repository's own address: `https://github.com/owner/name`. */
	url: string;
	/** The number of a GitHub pull request link. */
	pull?: number;
	notes: CodeUrlNote[];
};

export type CodeUrlProblem =
	| WebUrlProblem
	/** An account page, not a repository. */
	| "profile"
	| "gist"
	/** A site published from a repository (github.io), not the repository. */
	| "pages-site"
	| "raw-file"
	| "archive"
	/** Cloud storage, a hosted editor, a block-coding site, or any page that is not a repository. */
	| "not-a-repository";

export type CodeUrlResult = Parsed<CodeRepo, CodeUrlProblem>;
