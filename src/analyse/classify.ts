import {
	cloudStorageHosts,
	expiringFileHosts,
	githubReservedOwners,
	type HostEntry,
	notebookHosts,
	repositoryHosts,
	shareLinkHosts,
	videoExtensions,
} from "../catalogue/hosts.ts";
import { type LinkShape, linkShapes } from "../catalogue/link-shapes.ts";
import type { UrlClass, UrlIds } from "../model/url.ts";
import { findHostEntry, hostMatches } from "./host.ts";
import { decodedPath, parseCodeUrl, parseWebUrl, type WebUrl } from "./url.ts";

/**
 * Say what a link is: its kind (hosted, release, package, store, video, ...), the service it
 * belongs to and the ids in it (a package name, an extension id, a Discord client id). Text that
 * is not a web link is `unknown` with an empty host. Pure: nothing is fetched.
 */
export function classifyUrl(input: string): UrlClass {
	const parsed = parseWebUrl(input);
	if (!parsed.ok) return { kind: "unknown", host: "", ids: {} };
	return classifyWebUrl(parsed.value);
}

export function classifyWebUrl(web: WebUrl): UrlClass {
	const { host } = web;
	const path = decodedPath(web.url);
	return (
		directVideoFile(host, path) ??
		fromShapes(web, path) ??
		fromGithub(host, path) ??
		fromHostLists(web, path) ?? { kind: "hosted", host, ids: {} }
	);
}

function directVideoFile(host: string, path: string): UrlClass | undefined {
	const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
	if (
		!extension ||
		!videoExtensions.some((entry) => entry.extension === extension)
	) {
		return undefined;
	}
	return { kind: "video", host, service: "video-file", ids: { extension } };
}

function fromShapes(web: WebUrl, path: string): UrlClass | undefined {
	for (const shape of linkShapes) {
		const ids = matchShape(shape, web, path);
		if (ids)
			return { kind: shape.kind, host: web.host, service: shape.service, ids };
	}
	return undefined;
}

/** The ids of a link when it has this shape, otherwise nothing. */
function matchShape(
	shape: LinkShape,
	web: WebUrl,
	path: string,
): UrlIds | undefined {
	const pattern = shape.hosts.find((candidate) =>
		hostMatches(web.host, candidate),
	);
	if (pattern === undefined) return undefined;
	const match = shape.path?.exec(path);
	if (shape.path && !match) return undefined;
	const params = web.url.searchParams;
	if (shape.requireQuery?.some((name) => !params.has(name))) return undefined;
	const ids: UrlIds = { ...shape.fixed, ...match?.groups };
	for (const [name, idName] of Object.entries(shape.query ?? {})) {
		const value = params.get(name);
		if (value !== null) ids[idName] = value;
	}
	if (shape.subdomainId) {
		const creator = subdomainOf(web.host, pattern);
		if (creator) ids[shape.subdomainId] = creator;
	}
	return withoutUndefined(ids);
}

/** `someone` for `someone.itch.io` matched by `*.itch.io`; nothing for an exact pattern. */
function subdomainOf(host: string, pattern: string): string | undefined {
	if (!pattern.startsWith("*.")) return undefined;
	return host.slice(0, host.length - pattern.length + 1);
}

function withoutUndefined(ids: UrlIds): UrlIds {
	const entries = Object.entries(ids).filter(
		([, value]) => value !== undefined,
	);
	return Object.fromEntries(entries) as UrlIds;
}

const githubArchivePages = ["archive", "zipball", "tarball"];

function fromGithub(host: string, path: string): UrlClass | undefined {
	if (host === "gist.github.com" || host === "gist.githubusercontent.com") {
		return other(host, "github-gist");
	}
	if (host === "codeload.github.com") return other(host, "github-archive");
	if (host.endsWith(".githubusercontent.com")) return other(host, "github-raw");
	if (host !== "github.com") return undefined;
	const [owner, rawRepo, ...rest] = path
		.split("/")
		.filter((part) => part !== "");
	if (
		owner === undefined ||
		githubReservedOwners.includes(owner.toLowerCase())
	) {
		return other(host, "github");
	}
	if (rawRepo === undefined) return other(host, "github-profile", { owner });
	const repo = rawRepo.replace(/\.git$/, "");
	return githubRepoPage(host, { owner, repo }, rest);
}

function other(host: string, service: string, ids: UrlIds = {}): UrlClass {
	return { kind: "unknown", host, service, ids };
}

function githubRepoPage(host: string, repo: UrlIds, rest: string[]): UrlClass {
	const [page, second, ...more] = rest;
	const as = (
		kind: UrlClass["kind"],
		service: string,
		extra: UrlIds = {},
	): UrlClass => ({
		kind,
		host,
		service,
		ids: { ...repo, ...extra },
	});
	if (page === undefined) return as("repo", "github-repo");
	if (page === "tree") return as("repo", "github-tree");
	if (page === "blob") return as("repo", "github-blob");
	if (page === "pull" && second !== undefined && /^\d+$/.test(second)) {
		return as("repo", "github-pull", { pull: second });
	}
	if (githubArchivePages.includes(page)) return as("unknown", "github-archive");
	if (page === "releases") return githubReleasePage(as, second, more);
	return as("repo", "github-repo");
}

function githubReleasePage(
	as: (kind: UrlClass["kind"], service: string, extra?: UrlIds) => UrlClass,
	second: string | undefined,
	more: string[],
): UrlClass {
	if (second === undefined) return as("release", "github-releases");
	if (second === "latest") return as("release", "github-latest-release");
	if (second === "tag" && more.length > 0) {
		return as("release", "github-release-tag", { tag: more.join("/") });
	}
	const file = more.at(-1);
	if (second === "download" && file !== undefined && more.length > 1) {
		return as("release", "github-release-asset", {
			tag: more.slice(0, -1).join("/"),
			file,
		});
	}
	return as("release", "github-releases");
}

/** Repository hosts other than GitHub, notebooks and file shares: what the host lists say. */
function fromHostLists(web: WebUrl, path: string): UrlClass | undefined {
	const { host } = web;
	const where = { host, path };
	const notebook = findHostEntry(where, notebookHosts);
	if (notebook)
		return { kind: "notebook", host, service: slug(notebook), ids: {} };
	if (findHostEntry(where, repositoryHosts)) return fromRepositoryHost(web);
	const share = [shareLinkHosts, cloudStorageHosts, expiringFileHosts]
		.map((list) => findHostEntry(where, list))
		.find((entry) => entry !== undefined);
	return share ? other(host, slug(share)) : undefined;
}

function fromRepositoryHost(web: WebUrl): UrlClass {
	const parsed = parseCodeUrl(web.url.href);
	if (!parsed.ok) return other(web.host, "repository-host");
	const { provider, owner, name, pull } = parsed.value;
	const ids: UrlIds = { owner, repo: name };
	if (pull !== undefined) ids.pull = String(pull);
	return { kind: "repo", host: web.host, service: provider, ids };
}

function slug(entry: HostEntry): string {
	return entry.label
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}
