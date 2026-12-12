import type { HostEntry, HostOrigin } from "./hosts.ts";

// Section 9 of docs/ship-requirements.md: what a screenshot link looks like.

/**
 * Image hosts that only open for someone signed in to the service that holds the file. The CLI does
 * not ask them: no sign-in is the whole question.
 */
export const signedInFileHosts: readonly HostEntry[] = [
	{ host: "files.slack.com", label: "Slack file", origin: "shipshape" },
];

/**
 * Query parameters that sign a link for a limited time. A link expires when it has every parameter
 * of one set (names compared in lower case): Discord's `ex` and `hm`, and the signed links of
 * Amazon S3, Google Cloud Storage and CloudFront.
 */
export const expiringQuerySets: readonly (readonly string[])[] = [
	["ex", "hm"],
	["x-amz-expires"],
	["x-amz-signature"],
	["x-goog-expires"],
	["x-goog-signature"],
	["expires", "signature"],
];

/** A link to a page that shows an image, which is not a link to the image. */
export type ViewerPage = {
	/** What to call it in a report: "a GitHub file page". */
	label: string;
	/** Host patterns, as in `HostEntry`. */
	hosts: string[];
	/** Matched against the decoded path. */
	path: RegExp;
	/** The page is a viewer unless the link asks for the file itself with one of these query parameters. */
	unlessQuery?: Record<string, string>;
	/** How to get the link to the image itself. */
	how: string;
	origin: HostOrigin;
	/** Links that are viewer pages, and links of the same host that are the image. */
	examples: string[];
	images: string[];
};

export const viewerPages: readonly ViewerPage[] = [
	{
		label: "a GitHub file page",
		hosts: ["github.com"],
		path: /^\/[^/]+\/[^/]+\/blob\//,
		unlessQuery: { raw: "true" },
		how: "open the image on GitHub and copy the link of its Raw or Download button",
		origin: "shipshape",
		examples: ["https://github.com/o/r/blob/main/docs/shot.png"],
		images: [
			"https://github.com/o/r/raw/main/docs/shot.png",
			"https://raw.githubusercontent.com/o/r/main/docs/shot.png",
			"https://github.com/o/r/blob/main/docs/shot.png?raw=true",
		],
	},
	{
		label: "a Google Drive viewer",
		hosts: ["drive.google.com"],
		path: /^\/(?:file\/d\/|open$|drive\/)/,
		how: "Drive files need signing in and sharing set up: put the image in your repository instead",
		origin: "shipshape",
		examples: [
			"https://drive.google.com/file/d/1AbC/view?usp=sharing",
			"https://drive.google.com/open?id=1AbC",
		],
		images: ["https://drive.google.com/uc?export=view&id=1AbC"],
	},
	{
		label: "an Imgur page",
		hosts: ["imgur.com"],
		path: /^\/(?:a\/|gallery\/|[A-Za-z0-9]{5,8}$)/,
		how: "right-click the picture on Imgur and copy its image address (it ends in .png or .jpg and starts with i.imgur.com)",
		origin: "shipshape",
		examples: ["https://imgur.com/aBcDeF1", "https://imgur.com/a/xYz12"],
		images: ["https://i.imgur.com/aBcDeF1.png"],
	},
	{
		label: "a Gyazo page",
		hosts: ["gyazo.com"],
		path: /^\/[0-9a-f]{32}$/,
		how: "copy the image address from the page (it starts with i.gyazo.com)",
		origin: "shipshape",
		examples: ["https://gyazo.com/0123456789abcdef0123456789abcdef"],
		images: ["https://i.gyazo.com/0123456789abcdef0123456789abcdef.png"],
	},
	{
		label: "a Lightshot page",
		hosts: ["prnt.sc", "prntscr.com"],
		path: /^\/[a-z0-9]+$/,
		how: "open the page, then copy the address of the picture itself",
		origin: "shipshape",
		examples: ["https://prnt.sc/abc123"],
		images: ["https://image.prntscr.com/image/abc123.png"],
	},
	{
		label: "an ImgBB or Postimages page",
		hosts: ["ibb.co", "postimg.cc"],
		path: /^\/[A-Za-z0-9]+\/?$/,
		how: "copy the 'direct link' these sites show (it starts with i.ibb.co or i.postimg.cc)",
		origin: "shipshape",
		examples: ["https://ibb.co/AbCdEf", "https://postimg.cc/abcd1234"],
		images: ["https://i.ibb.co/AbCdEf/shot.png"],
	},
	{
		label: "a Dropbox preview page",
		hosts: ["dropbox.com"],
		path: /^\/(?:s|scl\/fi)\//,
		unlessQuery: { raw: "1", dl: "1" },
		how: "change dl=0 to raw=1 at the end of the link so it gives the file itself",
		origin: "shipshape",
		examples: ["https://www.dropbox.com/s/abc/shot.png?dl=0"],
		images: ["https://www.dropbox.com/s/abc/shot.png?raw=1"],
	},
	{
		label: "a Google Photos page",
		hosts: ["photos.app.goo.gl", "photos.google.com"],
		path: /^\/(?!$)/,
		how: "Google Photos links open a page, not the picture: put the image in your repository instead",
		origin: "shipshape",
		examples: [
			"https://photos.app.goo.gl/AbCdEf123",
			"https://photos.google.com/share/AF1Q",
		],
		images: [],
	},
];

/** Extensions of files that are not images and cannot be a screenshot: the video extensions of `hosts.ts` come with these. */
export const notImageExtensions: readonly string[] = ["pdf"];

/** The formats a browser shows in an `<img>` and a reviewer expects: PNG, JPEG, GIF, WebP, AVIF and BMP. */
export const plainImageFormats: readonly string[] = [
	"png",
	"jpeg",
	"gif",
	"webp",
	"avif",
	"bmp",
];
