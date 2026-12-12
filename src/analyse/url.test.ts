import { describe, expect, it } from "vitest";
import { normaliseCodeKey, parseCodeUrl, parseWebUrl } from "./url.ts";

describe("parseWebUrl", () => {
	it.each([
		["https://example.com", "https", "example.com"],
		["HTTP://WWW.Example.COM/Path?q=1#h", "http", "example.com"],
		["  https://example.com  ", "https", "example.com"],
		["https://example.com:8080/x", "https", "example.com"],
		["https://user:secret@example.com/", "https", "example.com"],
		["https://[::1]:3000/", "https", "::1"],
		["https://127.0.0.1/", "https", "127.0.0.1"],
		["https://bücher.example/", "https", "xn--bcher-kva.example"],
		["https://my_app.example.com/", "https", "my_app.example.com"],
	])("reads %s", (input, scheme, host) => {
		const parsed = parseWebUrl(input);
		expect(
			parsed.ok && { scheme: parsed.value.scheme, host: parsed.value.host },
		).toEqual({
			scheme,
			host,
		});
	});

	it.each([
		["", "empty"],
		["   ", "empty"],
		["github.com/a/b", "missing-scheme"],
		["example.com", "missing-scheme"],
		["localhost:3000", "missing-scheme"],
		["example.com:8080/path", "missing-scheme"],
		["javascript:alert(1)", "unsupported-scheme"],
		["mailto:a@example.com", "unsupported-scheme"],
		["file:///etc/hosts", "unsupported-scheme"],
		["ftp://example.com/a", "unsupported-scheme"],
		["data:text/html,hi", "unsupported-scheme"],
		["https://exa mple.com", "not-a-url"],
		["not a url", "not-a-url"],
		["https://", "not-a-url"],
	])("refuses %j as %s", (input, problem) => {
		const parsed = parseWebUrl(input);
		expect(!parsed.ok && parsed.problem).toBe(problem);
	});

	it("suggests the address with https in front", () => {
		const parsed = parseWebUrl("github.com/a/b");
		expect(!parsed.ok && parsed.suggestion).toBe("https://github.com/a/b");
	});
});

type Expected = {
	provider: string;
	owner: string;
	name: string;
	url: string;
	pull?: number;
	notes: object[];
};

const accepted: [string, Expected][] = [
	[
		"https://github.com/octocat/Hello-World",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [],
		},
	],
	[
		"http://github.com/octocat/Hello-World",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "http-upgraded" }],
		},
	],
	[
		"https://www.github.com/octocat/Hello-World/",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [],
		},
	],
	[
		"https://GitHub.com/OctoCat/Hello-World",
		{
			provider: "github",
			owner: "OctoCat",
			name: "Hello-World",
			url: "https://github.com/OctoCat/Hello-World",
			notes: [],
		},
	],
	[
		"https://github.com/octocat/Hello-World.git",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "git-suffix-removed" }],
		},
	],
	[
		"https://github.com/octocat/Hello-World?tab=readme-ov-file#readme",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [],
		},
	],
	[
		"https://github.com/octocat/Hello-World/tree/main",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "path-cut", removed: "/tree/main" }],
		},
	],
	[
		"https://github.com/octocat/Hello-World/blob/main/README.md",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "path-cut", removed: "/blob/main/README.md" }],
		},
	],
	[
		"https://github.com/octocat/Hello-World/releases",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "path-cut", removed: "/releases" }],
		},
	],
	[
		"https://github.com/octocat/Hello-World/releases/tag/v1.0",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "path-cut", removed: "/releases/tag/v1.0" }],
		},
	],
	[
		"https://github.com/octocat/Hello-World/issues/5",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "path-cut", removed: "/issues/5" }],
		},
	],
	[
		"https://github.com/octocat/Hello-World/pull/42",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			pull: 42,
			notes: [],
		},
	],
	[
		"https://github.com/octocat/Hello-World/pull/42/files",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			pull: 42,
			notes: [],
		},
	],
	[
		"https://github.com/octocat/Hello-World/pull/abc",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "path-cut", removed: "/pull/abc" }],
		},
	],
	[
		"git@github.com:octocat/Hello-World.git",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "ssh-address" }, { kind: "git-suffix-removed" }],
		},
	],
	[
		"ssh://git@github.com/octocat/Hello-World.git",
		{
			provider: "github",
			owner: "octocat",
			name: "Hello-World",
			url: "https://github.com/octocat/Hello-World",
			notes: [{ kind: "ssh-address" }, { kind: "git-suffix-removed" }],
		},
	],
	[
		"https://github.com/octocat/.github",
		{
			provider: "github",
			owner: "octocat",
			name: ".github",
			url: "https://github.com/octocat/.github",
			notes: [],
		},
	],
	[
		"https://gitlab.com/group/project",
		{
			provider: "gitlab",
			owner: "group",
			name: "project",
			url: "https://gitlab.com/group/project",
			notes: [],
		},
	],
	[
		"https://gitlab.com/group/sub/project/-/tree/main",
		{
			provider: "gitlab",
			owner: "group/sub",
			name: "project",
			url: "https://gitlab.com/group/sub/project",
			notes: [{ kind: "path-cut", removed: "/-/tree/main" }],
		},
	],
	[
		"https://gitlab.com/group/project/blob/main/a.md",
		{
			provider: "gitlab",
			owner: "group",
			name: "project",
			url: "https://gitlab.com/group/project",
			notes: [{ kind: "path-cut", removed: "/blob/main/a.md" }],
		},
	],
	[
		"https://gitlab.com/group/project.git",
		{
			provider: "gitlab",
			owner: "group",
			name: "project",
			url: "https://gitlab.com/group/project",
			notes: [{ kind: "git-suffix-removed" }],
		},
	],
	[
		"https://bitbucket.org/team/repo",
		{
			provider: "bitbucket",
			owner: "team",
			name: "repo",
			url: "https://bitbucket.org/team/repo",
			notes: [],
		},
	],
	[
		"https://bitbucket.org/team/repo/src/main/",
		{
			provider: "bitbucket",
			owner: "team",
			name: "repo",
			url: "https://bitbucket.org/team/repo",
			notes: [{ kind: "path-cut", removed: "/src/main" }],
		},
	],
	[
		"https://codeberg.org/someone/thing.git",
		{
			provider: "codeberg",
			owner: "someone",
			name: "thing",
			url: "https://codeberg.org/someone/thing",
			notes: [{ kind: "git-suffix-removed" }],
		},
	],
	[
		"https://git.sr.ht/~someone/thing",
		{
			provider: "sourcehut",
			owner: "~someone",
			name: "thing",
			url: "https://git.sr.ht/~someone/thing",
			notes: [],
		},
	],
	[
		"https://git.example.org/someone/thing",
		{
			provider: "other",
			owner: "someone",
			name: "thing",
			url: "https://git.example.org/someone/thing",
			notes: [{ kind: "unknown-host" }],
		},
	],
];

describe("parseCodeUrl, links that name a repository", () => {
	it.each(accepted)("reads %s", (input, expected) => {
		const parsed = parseCodeUrl(input);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		const { provider, owner, name, url, pull, notes } = parsed.value;
		const found: Expected = { provider, owner, name, url, notes };
		if (pull !== undefined) found.pull = pull;
		expect(found).toEqual(expected);
	});
});

const refused: [string, string, string?][] = [
	["", "empty"],
	["github.com/octocat/Hello-World", "missing-scheme"],
	["mailto:a@example.com", "unsupported-scheme"],
	["not a url", "not-a-url"],
	["https://github.com/octocat", "profile"],
	["https://github.com/octocat/", "profile"],
	["https://gitlab.com/group", "profile"],
	["https://gitlab.com/group/-/issues", "profile"],
	["https://bitbucket.org/team/", "profile"],
	["https://github.com", "not-a-repository", "github.com"],
	["https://github.com/orgs/someteam", "not-a-repository", "github.com/orgs"],
	["https://github.com/topics/game", "not-a-repository", "github.com/topics"],
	[
		"https://github.com/settings/profile",
		"not-a-repository",
		"github.com/settings",
	],
	["https://github.com/oct%20cat/hello", "not-a-repository", "github.com"],
	["https://git.sr.ht/someone/thing", "not-a-repository", "git.sr.ht"],
	["https://example.com", "not-a-repository", "example.com"],
	["https://example.com/onlyone", "not-a-repository", "example.com"],
	["https://gist.github.com/octocat/abc123", "gist"],
	["https://gist.githubusercontent.com/octocat/abc123/raw/a.js", "gist"],
	["https://octocat.github.io/Hello-World", "pages-site"],
	["https://octocat.github.io", "pages-site"],
	["https://someone.gitlab.io/thing", "pages-site"],
	["https://someone.codeberg.page/thing", "pages-site"],
	[
		"https://raw.githubusercontent.com/octocat/Hello-World/main/README.md",
		"raw-file",
	],
	["https://avatars.githubusercontent.com/u/583231", "raw-file"],
	[
		"https://codeload.github.com/octocat/Hello-World/zip/refs/heads/main",
		"archive",
	],
	["https://github.com/octocat/Hello-World/archive/refs/heads/main", "archive"],
	[
		"https://github.com/octocat/Hello-World/archive/refs/heads/main.zip",
		"archive",
	],
	["https://github.com/octocat/Hello-World/zipball/main", "archive"],
	["https://github.com/octocat/Hello-World/tarball/main", "archive"],
	[
		"https://github.com/octocat/Hello-World/releases/download/v1/app.zip",
		"archive",
	],
	["https://example.com/project.zip", "archive"],
	["https://example.com/project.tar.gz", "archive"],
	["https://example.com/project.7z", "archive"],
	[
		"https://drive.google.com/drive/folders/abc",
		"not-a-repository",
		"Google Drive",
	],
	["https://www.dropbox.com/sh/abc/xyz", "not-a-repository", "Dropbox"],
	["https://mega.nz/folder/abc", "not-a-repository", "MEGA"],
	["https://onedrive.live.com/?id=1", "not-a-repository", "OneDrive"],
	["https://replit.com/@someone/thing", "not-a-repository", "Replit"],
	["https://glitch.com/edit/#!/thing", "not-a-repository", "Glitch"],
	["https://codesandbox.io/s/thing", "not-a-repository", "CodeSandbox"],
	["https://stackblitz.com/edit/thing", "not-a-repository", "StackBlitz"],
	["https://scratch.mit.edu/projects/123", "not-a-repository", "Scratch"],
	["https://www.tinkercad.com/things/abc", "not-a-repository", "Tinkercad"],
	["https://www.figma.com/design/abc", "not-a-repository", "Figma"],
];

describe("parseCodeUrl, links that do not", () => {
	it.each(refused)("refuses %j as %s", (input, problem, detail) => {
		const parsed = parseCodeUrl(input);
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.problem).toBe(problem);
		if (detail !== undefined) expect(parsed.detail).toBe(detail);
	});

	it("suggests the address with https for a link without a scheme", () => {
		const parsed = parseCodeUrl("github.com/octocat/Hello-World");
		expect(!parsed.ok && parsed.suggestion).toBe(
			"https://github.com/octocat/Hello-World",
		);
	});
});

describe("normaliseCodeKey", () => {
	const same = [
		"https://github.com/octocat/Hello-World",
		"http://www.github.com/OCTOCAT/hello-world.git/",
		"https://github.com/octocat/Hello-World/tree/main/src",
		"https://github.com/octocat/Hello-World?tab=readme#top",
		"git@github.com:octocat/Hello-World.git",
		"github.com/octocat/Hello-World",
		"  https://github.com/octocat/Hello-World/releases  ",
	];

	it("gives one key to every way of writing the same repository", () => {
		const keys = new Set(same.map(normaliseCodeKey));
		expect([...keys]).toEqual(["github.com/octocat/hello-world"]);
	});

	it.each([
		[
			"https://github.com/octocat/Hello-World/pull/3",
			"github.com/octocat/hello-world/pull/3",
		],
		[
			"https://gitlab.com/Group/Sub/Project/-/tree/main",
			"gitlab.com/group/sub/project",
		],
		["https://codeberg.org/Someone/Thing.git", "codeberg.org/someone/thing"],
		["https://git.example.org/Someone/Thing", "git.example.org/someone/thing"],
	])("%s has the key %s", (input, key) => {
		expect(normaliseCodeKey(input)).toBe(key);
	});

	it("keeps a pull request apart from its repository and from another repository", () => {
		expect(normaliseCodeKey("https://github.com/a/b/pull/1")).not.toBe(
			normaliseCodeKey("https://github.com/a/b"),
		);
		expect(normaliseCodeKey("https://github.com/a/b/pull/1")).not.toBe(
			normaliseCodeKey("https://github.com/a/b/pull/2"),
		);
		expect(normaliseCodeKey("https://github.com/a/b")).not.toBe(
			normaliseCodeKey("https://github.com/a/c"),
		);
	});

	it("cleans a link that is not a repository the same way, so equal odd links match", () => {
		expect(
			normaliseCodeKey(
				"https://drive.google.com/drive/folders/Abc?usp=sharing",
			),
		).toBe(normaliseCodeKey("http://www.DRIVE.google.com/drive/folders/abc/"));
	});

	it("gives an empty key to empty text", () => {
		expect(normaliseCodeKey("   ")).toBe("");
	});
});
