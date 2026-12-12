/**
 * What a link is for, as far as its address shows. The Playable URL rules ask for one of these per
 * project type (the accepted forms in docs/ship-requirements.md, section 7).
 */
export const urlKinds = [
	/** A web page or app on some host: GitHub Pages, itch.io, a custom domain. */
	"hosted",
	/** A GitHub (or GitLab) releases page. */
	"release",
	/** A page of a package on a registry: npm, PyPI, crates.io and similar. */
	"package",
	/** A store or listing: extensions, apps, mods, container images, Roblox games. */
	"store",
	/** A test release: TestFlight, a Play testing link. */
	"test-release",
	/** A Discord or Slack install link, or an invite to a server or channel. */
	"invite",
	/** A video: YouTube, Vimeo, Loom, or a direct video file. */
	"video",
	/** A source repository page. */
	"repo",
	/** A hosted notebook (Colab, Binder and similar). */
	"notebook",
	/** Anything else, including links that are not a way to try a project (a profile, a file share). */
	"unknown",
] as const;

export type UrlKind = (typeof urlKinds)[number];

/**
 * The names of the ids a link can carry. Each is the text found in the link, decoded and not
 * judged: a Chrome extension id is reported as written, and `isChromeExtensionId` says whether
 * it has the right shape.
 */
export const urlIdNames = [
	"owner",
	"repo",
	"tag",
	"file",
	"pull",
	"name",
	"namespace",
	"slug",
	"extensionId",
	"packageId",
	"appId",
	"code",
	"placeId",
	"clientId",
	"scope",
	"userScope",
	"permissions",
	"inviteCode",
	"projectType",
	"game",
	"category",
	"creator",
	"videoId",
	"extension",
	"workshopId",
	"item",
] as const;

export type UrlIdName = (typeof urlIdNames)[number];

export type UrlIds = Partial<Record<UrlIdName, string>>;

/** The result of looking at one link. */
export type UrlClass = {
	kind: UrlKind;
	/** Lower case, without `www.` and without a trailing dot. Empty when the text is not a web link. */
	host: string;
	/**
	 * The service the link belongs to, as a lower-case slug (`npm`, `pypi`, `discord-install`,
	 * `chrome-web-store`, `github-release-tag`, ...), when the catalogue knows it.
	 */
	service?: string;
	ids: UrlIds;
};
