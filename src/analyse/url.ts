import {
	blockCodingHosts,
	cloudStorageHosts,
	githubReservedOwners,
	hostedEditorHosts,
} from "../catalogue/hosts.ts";
import { findHostEntry, normaliseHost } from "./host.ts";

export type WebUrl = {
	url: URL;
	scheme: "http" | "https";
	/** Lower case, without `www.` and a trailing dot. */
	host: string;
};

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

function fail<Problem extends string>(
	problem: Problem,
	extra: { suggestion?: string; detail?: string } = {},
): Failure<Problem> {
	return { ok: false, problem, ...extra };
}

const schemePattern = /^([a-z][a-z0-9+.-]*):/i;
const hostAndPortPattern = /^[a-z][a-z0-9+.-]*:\d+(?:[/?#]|$)/i;

/** Parse text into a web link with the scheme http or https. Pure: nothing is fetched. */
export function parseWebUrl(input: string): Parsed<WebUrl, WebUrlProblem> {
	const text = input.trim();
	if (text === "") return fail("empty");
	if (/\s/.test(text)) return fail("not-a-url");
	const scheme = schemePattern.exec(text)?.[1]?.toLowerCase();
	if (scheme === undefined || hostAndPortPattern.test(text)) {
		return fail("missing-scheme", { suggestion: `https://${text}` });
	}
	if (scheme !== "http" && scheme !== "https")
		return fail("unsupported-scheme");
	try {
		const url = new URL(text);
		return {
			ok: true,
			value: { url, scheme, host: normaliseHost(url.hostname) },
		};
	} catch {
		return fail("not-a-url");
	}
}

export type CodeProvider =
	| "github"
	| "gitlab"
	| "bitbucket"
	| "codeberg"
	| "sourcehut"
	| "other";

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

const sshAddress = /^(?:ssh:\/\/)?git@([^:/\s]+)[:/](.+)$/i;
const archiveExtensions = /\.(?:zip|tar|tgz|tar\.gz|tar\.bz2|rar|7z)$/i;

/** Read a Code URL: which repository it names, and what was cut or assumed on the way. */
export function parseCodeUrl(input: string): CodeUrlResult {
	const notes: CodeUrlNote[] = [];
	let text = input.trim();
	const ssh = sshAddress.exec(text);
	if (ssh) {
		text = `https://${ssh[1]}/${ssh[2]}`;
		notes.push({ kind: "ssh-address" });
	}
	const parsed = parseWebUrl(text);
	if (!parsed.ok) return parsed;
	const { url, scheme, host } = parsed.value;
	if (scheme === "http") notes.push({ kind: "http-upgraded" });
	const segments = pathSegments(url);
	const refusal = notARepository(host, segments);
	if (refusal) return refusal;
	return repositoryAt(host, segments, notes);
}

/** The path of a link with its percent escapes decoded, so `@scope%2Fpkg` reads as `@scope/pkg`. */
export function decodedPath(url: URL): string {
	return decodeSegment(url.pathname);
}

function pathSegments(url: URL): string[] {
	return url.pathname
		.split("/")
		.filter((part) => part !== "")
		.map(decodeSegment);
}

function decodeSegment(part: string): string {
	try {
		return decodeURIComponent(part);
	} catch {
		return part;
	}
}

/** Links that can never be a repository, whatever their path. */
function notARepository(
	host: string,
	segments: string[],
): Failure<CodeUrlProblem> | undefined {
	const last = segments.at(-1) ?? "";
	if (host === "gist.github.com" || host === "gist.githubusercontent.com") {
		return fail("gist");
	}
	if (host.endsWith(".githubusercontent.com")) return fail("raw-file");
	if (host === "codeload.github.com") return fail("archive");
	if (
		/\.(?:github|gitlab|bitbucket)\.io$|\.codeberg\.page$|\.srht\.site$/.test(
			host,
		)
	) {
		return fail("pages-site");
	}
	if (archiveExtensions.test(last)) return fail("archive");
	if (
		host === "github.com" &&
		["archive", "zipball", "tarball"].includes(segments[2] ?? "")
	) {
		return fail("archive");
	}
	const blocked = [cloudStorageHosts, hostedEditorHosts, blockCodingHosts]
		.map((list) => findHostEntry({ host }, list))
		.find((entry) => entry !== undefined);
	return blocked
		? fail("not-a-repository", { detail: blocked.label })
		: undefined;
}

function repositoryAt(
	host: string,
	segments: string[],
	notes: CodeUrlNote[],
): CodeUrlResult {
	switch (host) {
		case "github.com":
			return githubRepository(segments, notes);
		case "gitlab.com":
			return gitlabRepository(segments, notes);
		case "bitbucket.org":
			return twoSegmentRepository("bitbucket", host, segments, notes);
		case "codeberg.org":
			return twoSegmentRepository("codeberg", host, segments, notes);
		case "git.sr.ht":
		case "hg.sr.ht":
			return sourcehutRepository(host, segments, notes);
		default:
			return unknownHostRepository(host, segments, notes);
	}
}

const ownerPattern = /^[\w.-]+$/;

function githubRepository(
	segments: string[],
	notes: CodeUrlNote[],
): CodeUrlResult {
	const [owner, rawName, ...rest] = segments;
	if (owner === undefined)
		return fail("not-a-repository", { detail: "github.com" });
	if (githubReservedOwners.includes(owner.toLowerCase())) {
		return fail("not-a-repository", { detail: `github.com/${owner}` });
	}
	if (rawName === undefined) return fail("profile");
	const name = withoutGitSuffix(rawName, notes);
	if (!ownerPattern.test(owner) || !ownerPattern.test(name)) {
		return fail("not-a-repository", { detail: "github.com" });
	}
	const pull =
		rest[0] === "pull" && /^\d+$/.test(rest[1] ?? "")
			? Number(rest[1])
			: undefined;
	if (pull === undefined && rest.length > 0) {
		notes.push({ kind: "path-cut", removed: `/${rest.join("/")}` });
	}
	return repo("github", "github.com", owner, name, notes, pull);
}

/** Page names that, in links older than the `/-/` marker, end the project path (after a group and a project). */
const gitlabLegacyStops = [
	"tree",
	"blob",
	"issues",
	"merge_requests",
	"pipelines",
	"wikis",
	"commits",
	"releases",
	"tags",
	"branches",
];

/** GitLab keeps the project path before the `/-/` marker, or before a page name in older links. */
function gitlabStop(segments: string[]): number {
	const dash = segments.indexOf("-");
	if (dash !== -1) return dash;
	return segments.findIndex(
		(part, index) => index >= 2 && gitlabLegacyStops.includes(part),
	);
}

function gitlabRepository(
	segments: string[],
	notes: CodeUrlNote[],
): CodeUrlResult {
	const stop = gitlabStop(segments);
	const projectPath = stop === -1 ? segments : segments.slice(0, stop);
	if (projectPath.length === 0)
		return fail("not-a-repository", { detail: "gitlab.com" });
	if (projectPath.length === 1) return fail("profile");
	if (stop !== -1) {
		notes.push({
			kind: "path-cut",
			removed: `/${segments.slice(stop).join("/")}`,
		});
	}
	const name = withoutGitSuffix(projectPath.at(-1) ?? "", notes);
	const owner = projectPath.slice(0, -1).join("/");
	return repo("gitlab", "gitlab.com", owner, name, notes);
}

function twoSegmentRepository(
	provider: CodeProvider,
	host: string,
	segments: string[],
	notes: CodeUrlNote[],
): CodeUrlResult {
	const [owner, rawName, ...rest] = segments;
	if (owner === undefined) return fail("not-a-repository", { detail: host });
	if (rawName === undefined) return fail("profile");
	if (rest.length > 0)
		notes.push({ kind: "path-cut", removed: `/${rest.join("/")}` });
	return repo(provider, host, owner, withoutGitSuffix(rawName, notes), notes);
}

function sourcehutRepository(
	host: string,
	segments: string[],
	notes: CodeUrlNote[],
): CodeUrlResult {
	if (!segments[0]?.startsWith("~"))
		return fail("not-a-repository", { detail: host });
	return twoSegmentRepository("sourcehut", host, segments, notes);
}

/** A host that is not on the list: taken to be a self-hosted forge when the path looks like `owner/name`. */
function unknownHostRepository(
	host: string,
	segments: string[],
	notes: CodeUrlNote[],
): CodeUrlResult {
	if (segments.length < 2) return fail("not-a-repository", { detail: host });
	notes.push({ kind: "unknown-host" });
	return twoSegmentRepository("other", host, segments, notes);
}

function withoutGitSuffix(name: string, notes: CodeUrlNote[]): string {
	if (!name.endsWith(".git") || name === ".git") return name;
	notes.push({ kind: "git-suffix-removed" });
	return name.slice(0, -".git".length);
}

function repo(
	provider: CodeProvider,
	host: string,
	owner: string,
	name: string,
	notes: CodeUrlNote[],
	pull?: number,
): CodeUrlResult {
	const value: CodeRepo = {
		provider,
		host,
		owner,
		name,
		url: `https://${host}/${owner}/${name}`,
		notes,
	};
	if (pull !== undefined) value.pull = pull;
	return { ok: true, value };
}

/**
 * A key under which two Code URLs for the same repository are equal: lower case, no scheme, no
 * `www.`, no `.git`, no trailing slash, no query or fragment, extra pages cut. A pull request has
 * its own key. Text that is not a repository link still gets a key (cleaned the same way), so two
 * identical odd links are still found to be the same.
 */
export function normaliseCodeKey(input: string): string {
	const parsed = parseWithScheme(input);
	if (!parsed.ok) return looseKey(input);
	const { host, owner, name, pull } = parsed.value;
	const key = `${host}/${owner}/${name}${pull === undefined ? "" : `/pull/${pull}`}`;
	return key.toLowerCase();
}

/** `github.com/a/b` typed without `https://` is read as if it had been written with it. */
function parseWithScheme(input: string): CodeUrlResult {
	const parsed = parseCodeUrl(input);
	if (parsed.ok || parsed.problem !== "missing-scheme" || !parsed.suggestion)
		return parsed;
	return parseCodeUrl(parsed.suggestion);
}

function looseKey(input: string): string {
	return input
		.trim()
		.toLowerCase()
		.replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
		.replace(/^www\./, "")
		.replace(/[?#].*$/, "")
		.replace(/\/+$/, "")
		.replace(/\.git$/, "");
}
