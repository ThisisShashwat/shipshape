/** Where a fact was read, and when. */
export type Source = { label: string; url: string; readAt: string };

/** Why a fact could not be read. A fact is either read or explained, never silently missing. */
export type Why =
	/** The browser may not read this cross-origin response. */
	| { reason: "browser-cors" }
	/** An http link cannot be fetched from the https page. */
	| { reason: "browser-mixed-content" }
	/** A browser could not reach a site either way it can ask (a read, then an opaque request): the site may be down, or may refuse a browser and still work for everyone else. */
	| { reason: "browser-unreachable" }
	/** DNS, connection refused, TLS or offline. */
	| { reason: "network"; detail: string }
	| { reason: "timeout" }
	/** GitHub's limit, or another service's when `service` names it (a package registry). */
	| { reason: "rate-limited"; resetAt?: string; service?: string }
	| { reason: "not-found" }
	| { reason: "forbidden" }
	| { reason: "too-large" }
	/** A bot-protection page answered instead of the site (a Cloudflare challenge, say): a person's browser may get past it, shipshape cannot. */
	| { reason: "bot-protection"; detail: string }
	/** For example a GitLab repository in version 1. */
	| { reason: "unsupported-host"; host: string }
	/** The link given cannot be read as what it should be (a repository), so nothing was fetched. */
	| { reason: "invalid-link"; detail: string }
	/** The file is in a format shipshape cannot read (a spreadsheet, say), so nothing was fetched. */
	| { reason: "unreadable-format"; detail: string };

export type Fact<T> =
	| { ok: true; value: T; source: Source }
	| { ok: false; why: Why; source: Source };

/**
 * The facts the engine can gather. A rule lists the ones it needs, so that only those are fetched.
 * The shape of each fact is defined next to the code that produces it.
 */
export const factKeys = [
	"repo",
	"tree",
	/** The text of the package manifests chosen from the tree, read after it. */
	"files",
	/** The text of the files that hold a library's public names (its entry point), read once the type is known. */
	"entry",
	/** The text of the files the hardware rules read: the bill of materials, a schematic, a few firmware sources. */
	"hardware",
	/** The text of a few Markdown files of the docs folder, for a library's names and an extension's store links. */
	"docs",
	/** The text of the first few HTML pages, for a program's rule about what the pages hold (planned from the program, not from the project's type). */
	"pages",
	/** The text of the license file, read only when GitHub could not name the license. */
	"licenseText",
	"readme",
	"languages",
	"commits",
	/** The files each of the newest commits changed, one request per commit, read once the commits are. */
	"changes",
	/** The commits and files since the date of an earlier submission, when the person gave one. */
	"since",
	"releases",
	/** The probe of the Playable URL: status, redirects, timing. */
	"playable",
	/** The Playable URL's page, read: title, forms, links, text. */
	"page",
	/** What itch.io's public data says about the game the Playable URL names, asked only when a browser cannot read the page. */
	"listing",
	/** What TestFlight, the App Store, Google Play or Discord says about the Playable URL (and, for a bot, the server invites a README gives). */
	"standing",
	"screenshot",
	/** The first pictures the README shows from a web address, each loaded: whether it is an image that answers. */
	"readmePictures",
	"registry",
	"pull",
	/** The git submodules of the repository: where each points and whether a GitHub one is public. */
	"submodules",
] as const;

export type FactKey = (typeof factKeys)[number];
