/** Who named an entry: Hack Club's guidelines, or shipshape as an example of a category the guidelines name. */
export type HostOrigin = "guidelines" | "shipshape";

export type HostEntry = {
	/**
	 * `example.com` matches that host (and `www.example.com`). `*.example.com` matches every
	 * subdomain at any depth, not `example.com` itself.
	 */
	host: string;
	/** What to call it in a report. */
	label: string;
	origin: HostOrigin;
	/** Only links whose path starts with this match, for example `/spaces`. */
	path?: string;
};

function entries(
	origin: HostOrigin,
	label: string,
	...hosts: string[]
): HostEntry[] {
	return hosts.map((host) => ({ host, label, origin }));
}

function entryAt(
	origin: HostOrigin,
	label: string,
	host: string,
	...paths: string[]
): HostEntry[] {
	return paths.map((path) => ({ host, label, origin, path }));
}

const googleDrive = entries(
	"guidelines",
	"Google Drive",
	"drive.google.com",
	"drive.usercontent.google.com",
);
const dropbox = entries(
	"shipshape",
	"Dropbox",
	"dropbox.com",
	"dl.dropboxusercontent.com",
);
const oneDrive = entries(
	"shipshape",
	"OneDrive",
	"onedrive.live.com",
	"1drv.ms",
	"*.sharepoint.com",
);
const mega = entries("shipshape", "MEGA", "mega.nz", "mega.io");

// Section 8 of docs/ship-requirements.md: web hosts.

/** Not allowed for a web project. */
export const webDisallowed: readonly HostEntry[] = [
	...entries(
		"guidelines",
		"Streamlit",
		"*.streamlit.app",
		"share.streamlit.io",
	),
	...entries("guidelines", "Render", "*.onrender.com", "render.com"),
];

/** Free tiers that put a site to sleep: a note even when the answer was fast. */
export const webSlowStart: readonly HostEntry[] = [
	...entries("shipshape", "Hugging Face Spaces", "*.hf.space"),
	...entryAt("shipshape", "Hugging Face Spaces", "huggingface.co", "/spaces"),
	...entries("shipshape", "Heroku", "*.herokuapp.com"),
	...entries("shipshape", "Replit deployments", "*.replit.app"),
	...entries("shipshape", "Koyeb", "*.koyeb.app"),
	...entries("shipshape", "Fly.io", "*.fly.dev"),
];

/** The hosts the guidelines suggest instead. */
export const webSuggested: readonly HostEntry[] = [
	...entries("guidelines", "Hack Club Nest", "*.hackclub.app"),
	...entries("guidelines", "Railway", "*.railway.app"),
	...entries("guidelines", "Vercel", "*.vercel.app"),
];

/** Also fine: static hosts with no start-up wait. */
export const webAccepted: readonly HostEntry[] = [
	...entries("guidelines", "GitHub Pages", "*.github.io"),
	...entries("guidelines", "itch.io", "*.itch.io"),
	...entries("shipshape", "Netlify", "*.netlify.app"),
	...entries("shipshape", "Cloudflare Pages", "*.pages.dev"),
];

/** Tunnels and cloud-editor development addresses: they stop working when the session ends. */
export const ephemeralHosts: readonly HostEntry[] = [
	...entries(
		"shipshape",
		"ngrok",
		"*.ngrok.io",
		"*.ngrok-free.app",
		"*.ngrok.app",
		"*.ngrok.dev",
	),
	...entries("shipshape", "Cloudflare quick tunnel", "*.trycloudflare.com"),
	...entries("shipshape", "localtunnel", "*.loca.lt"),
	...entries("shipshape", "localhost.run", "*.localhost.run", "*.lhr.life"),
	...entries("shipshape", "Serveo", "serveo.net"),
	...entries("shipshape", "bore", "bore.pub"),
	...entries("shipshape", "Dev Tunnels", "*.devtunnels.ms"),
	...entries("shipshape", "GitHub Codespaces", "*.app.github.dev"),
	...entries("shipshape", "Gitpod", "*.gitpod.io"),
	...entries("shipshape", "StackBlitz", "*.stackblitz.io", "*.webcontainer.io"),
	...entries("shipshape", "Replit development", "*.replit.dev"),
];

/** Hosted notebooks: a development tool, not a deployable demo. */
export const notebookHosts: readonly HostEntry[] = [
	...entries(
		"guidelines",
		"Google Colab",
		"colab.research.google.com",
		"colab.google",
	),
	...entries("shipshape", "Binder", "mybinder.org", "*.mybinder.org"),
	...entries("shipshape", "Jupyter", "try.jupyter.org"),
	...entryAt("shipshape", "Jupyter", "jupyter.org", "/try"),
	...entries("shipshape", "nbviewer", "nbviewer.org", "nbviewer.jupyter.org"),
	...entryAt(
		"shipshape",
		"Kaggle notebook",
		"kaggle.com",
		"/code",
		"/kernels",
		"/notebooks",
	),
	...entries("shipshape", "Deepnote", "deepnote.com", "*.deepnote.com"),
	...entries("shipshape", "Datalore", "datalore.jetbrains.com"),
	...entries("shipshape", "Observable", "observablehq.com"),
];

// Demo videos.

/** Not allowed for a demo video. */
export const videoDisallowed: readonly HostEntry[] = [
	...googleDrive,
	...entryAt("guidelines", "Google Docs file", "docs.google.com", "/file"),
];

/** The hosts the guidelines name for a demo video. */
export const videoPreferred: readonly HostEntry[] = [
	...entries(
		"guidelines",
		"YouTube",
		"youtube.com",
		"*.youtube.com",
		"youtu.be",
	),
	...entries("guidelines", "Vimeo", "vimeo.com", "*.vimeo.com"),
	// The CDN serves from cdn.hackclub-assets.com; older uploads used other hackclub.com hosts.
	...entries(
		"guidelines",
		"Hack Club CDN",
		"*.hackclub.com",
		"*.hackclub-assets.com",
	),
	...entryAt(
		"guidelines",
		"GitHub attachment",
		"github.com",
		"/user-attachments",
	),
	...entries("guidelines", "GitHub raw file", "raw.githubusercontent.com"),
	...entries(
		"guidelines",
		"GitHub attachment",
		"user-images.githubusercontent.com",
	),
];

/** Other video hosts: they work, but the guidelines prefer the ones above. */
export const videoOther: readonly HostEntry[] = [
	...entries("shipshape", "Loom", "loom.com", "*.loom.com"),
	...entries("shipshape", "Streamable", "streamable.com"),
	...dropbox,
	...oneDrive,
	...mega,
];

/** File links (a video or an image) that expire or need a sign-in: a stronger note. */
export const expiringFileHosts: readonly HostEntry[] = [
	...entries(
		"shipshape",
		"Discord file",
		"cdn.discordapp.com",
		"media.discordapp.net",
	),
	...entries("shipshape", "Slack file", "files.slack.com"),
	// Observed on the rendered pages of public repositories on 2026-12-12: a picture attached on GitHub
	// (dropped into a README, an issue or a comment) is shown from this host with a `jwt` token whose
	// `exp` is 300 seconds after its `nbf`. The permanent address of the same picture is the
	// `github.com/user-attachments/assets/<id>` one, which GitHub redirects to a fresh signed link.
	...entries(
		"shipshape",
		"temporary GitHub image",
		"private-user-images.githubusercontent.com",
	),
];

export type VideoExtensionLevel = "preferred" | "warn" | "disallowed";

export type VideoExtension = {
	extension: string;
	level: VideoExtensionLevel;
	origin: HostOrigin;
};

/**
 * Direct video files. The guidelines prefer `.mp4` and rule out uncommon formats that some
 * devices cannot play without conversion; where the line falls for each format is shipshape's reading.
 */
export const videoExtensions: readonly VideoExtension[] = [
	{ extension: "mp4", level: "preferred", origin: "guidelines" },
	{ extension: "webm", level: "preferred", origin: "shipshape" },
	{ extension: "mov", level: "warn", origin: "shipshape" },
	{ extension: "m4v", level: "warn", origin: "shipshape" },
	{ extension: "ogv", level: "warn", origin: "shipshape" },
	{ extension: "avi", level: "disallowed", origin: "shipshape" },
	{ extension: "wmv", level: "disallowed", origin: "shipshape" },
	{ extension: "mkv", level: "disallowed", origin: "shipshape" },
	{ extension: "flv", level: "disallowed", origin: "shipshape" },
	{ extension: "mpg", level: "disallowed", origin: "shipshape" },
	{ extension: "mpeg", level: "disallowed", origin: "shipshape" },
	{ extension: "3gp", level: "disallowed", origin: "shipshape" },
];

// Eligibility and policy checks on a link.

/** Algorithm challenge sites: solutions to them are not a project. */
export const algorithmChallengeHosts: readonly HostEntry[] = [
	...entries("guidelines", "LeetCode", "leetcode.com", "leetcode.cn"),
	...entries("shipshape", "Codeforces", "codeforces.com"),
	...entries("shipshape", "AtCoder", "atcoder.jp"),
	...entries("shipshape", "HackerRank", "hackerrank.com"),
	...entries("shipshape", "CodeChef", "codechef.com"),
	...entries("shipshape", "Project Euler", "projecteuler.net"),
	...entries("shipshape", "Kattis", "kattis.com", "*.kattis.com"),
	...entries("shipshape", "Codewars", "codewars.com"),
];

/** Block-coding sites: a disallowed format. */
export const blockCodingHosts: readonly HostEntry[] = [
	...entries("guidelines", "Scratch", "scratch.mit.edu"),
	...entries("shipshape", "TurboWarp", "turbowarp.org"),
	...entries("shipshape", "Snap!", "snap.berkeley.edu"),
	...entries(
		"shipshape",
		"MIT App Inventor",
		"appinventor.mit.edu",
		"*.appinventor.mit.edu",
	),
];

/** A block editor that also edits text: a reviewer decides. */
export const blockCodingReviewHosts: readonly HostEntry[] = [
	...entries(
		"shipshape",
		"MakeCode",
		"makecode.com",
		"*.makecode.com",
		"makecode.microbit.org",
	),
];

/** Where hackathon projects are listed: a link to one is a sign the project was made for a hackathon. */
export const hackathonHosts: readonly HostEntry[] = [
	...entries("guidelines", "Devpost", "devpost.com", "*.devpost.com"),
	...entries("shipshape", "Devfolio", "devfolio.co", "*.devfolio.co"),
	...entries("shipshape", "DoraHacks", "dorahacks.io", "*.dorahacks.io"),
	...entries("shipshape", "ETHGlobal", "ethglobal.com", "*.ethglobal.com"),
];

/** Where a redirect to a sign-in page lands. */
export const signInHosts: readonly HostEntry[] = [
	...entries("guidelines", "Google sign-in", "accounts.google.com"),
	...entries(
		"guidelines",
		"Microsoft sign-in",
		"login.microsoftonline.com",
		"login.live.com",
	),
	...entryAt(
		"guidelines",
		"GitHub sign-in",
		"github.com",
		"/login",
		"/session",
	),
	...entries("shipshape", "Apple sign-in", "appleid.apple.com"),
	...entries("shipshape", "Auth0", "*.auth0.com"),
	...entries("shipshape", "Okta", "*.okta.com"),
	...entries("shipshape", "Clerk", "*.clerk.accounts.dev"),
	...entries("shipshape", "Amazon Cognito", "*.amazoncognito.com"),
];

/** Share links: public only if their owner set sharing to "anyone with the link". */
export const shareLinkHosts: readonly HostEntry[] = [
	...googleDrive,
	...entries("guidelines", "Google Docs", "docs.google.com"),
	...entries(
		"guidelines",
		"Dropbox",
		"dropbox.com",
		"dl.dropboxusercontent.com",
	),
	...entries(
		"guidelines",
		"OneDrive",
		"onedrive.live.com",
		"1drv.ms",
		"*.sharepoint.com",
	),
	...entries("guidelines", "Notion", "notion.so", "*.notion.site"),
];

// Code URLs.

/** Version-control hosts: the Code URL points at a repository here. */
export const repositoryHosts: readonly HostEntry[] = [
	...entries("guidelines", "GitHub", "github.com"),
	...entries("guidelines", "GitLab", "gitlab.com"),
	...entries("guidelines", "Bitbucket", "bitbucket.org"),
	...entries("guidelines", "Codeberg", "codeberg.org"),
	...entries("guidelines", "SourceHut", "git.sr.ht", "hg.sr.ht"),
	...entries("shipshape", "Gitea", "gitea.com"),
];

/** Cloud storage: a folder of files is not a repository. */
export const cloudStorageHosts: readonly HostEntry[] = [
	...googleDrive,
	...dropbox,
	...oneDrive,
	...mega,
	...entries("shipshape", "Box", "app.box.com", "*.box.com"),
];

/** Hosted editors: a project on one of them is not a repository. */
export const hostedEditorHosts: readonly HostEntry[] = [
	...entries("shipshape", "Replit", "replit.com"),
	...entries("shipshape", "Glitch", "glitch.com"),
	...entries("shipshape", "CodeSandbox", "codesandbox.io"),
	...entries("shipshape", "StackBlitz", "stackblitz.com"),
	...entries("shipshape", "CodePen", "codepen.io"),
	...entries("shipshape", "JSFiddle", "jsfiddle.net"),
	...entries("shipshape", "Tinkercad", "tinkercad.com"),
	...entries("shipshape", "Figma", "figma.com"),
	...entries("shipshape", "Canva", "canva.com"),
	...entries("shipshape", "Notion", "notion.so", "*.notion.site"),
];

// Section 8 of docs/ship-requirements.md: CAD hosts.

/** CAD the guidelines do not accept: a model made here is not a technical one. */
export const cadDisallowed: readonly HostEntry[] = [
	...entries("guidelines", "Tinkercad", "tinkercad.com"),
];

/** CAD the guidelines suggest, and where a link to the model counts as its modifiable source. */
export const cadSuggested: readonly HostEntry[] = [
	...entries("guidelines", "Onshape", "onshape.com", "*.onshape.com"),
	...entries(
		"guidelines",
		"Fusion",
		"a360.co",
		"*.autodesk.com",
		"*.autodesk360.com",
	),
];

/**
 * Top-level GitHub paths that are pages of the site, not accounts, so `github.com/<this>/<x>`
 * is not a repository.
 */
export const githubReservedOwners: readonly string[] = [
	"about",
	"apps",
	"codespaces",
	"collections",
	"contact",
	"customer-stories",
	"enterprise",
	"events",
	"explore",
	"features",
	"issues",
	"join",
	"login",
	"marketplace",
	"new",
	"notifications",
	"orgs",
	"pricing",
	"pulls",
	"readme",
	"search",
	"security",
	"sessions",
	"settings",
	"site",
	"sponsors",
	"team",
	"topics",
	"trending",
	"users",
];

// Other places a Playable URL can point at.

/** Online emulators: a link here opens the project with a game loaded. */
export const emulatorHosts: readonly HostEntry[] = [
	...entries("guidelines", "Sprig", "sprig.hackclub.com"),
	...entryAt("shipshape", "v86", "copy.sh", "/v86"),
	...entryAt("shipshape", "JSLinux", "bellard.org", "/jslinux"),
	...entries("shipshape", "EmulatorJS", "emulatorjs.org"),
];
