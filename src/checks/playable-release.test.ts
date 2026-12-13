import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import type { ReleaseSummary } from "../model/github.ts";
import { probeOf, runCheck, secondsTo, withProbe } from "./playable-facts.ts";
import { isSourceAsset, playableReleaseChecks } from "./playable-release.ts";
import { failed, read } from "./test-facts.ts";

// Every release here is made up (synthetic): each holds one thing a rule looks at.
const asset = (name: string) => ({
	name,
	size: 1000,
	contentType: "application/octet-stream",
	downloads: 0,
});

const release = (
	tag: string,
	files: string[],
	more: Partial<ReleaseSummary> = {},
): ReleaseSummary => ({
	tag,
	draft: false,
	prerelease: false,
	assets: files.map(asset),
	...more,
});

const withReleases = (...releases: ReleaseSummary[]): Partial<Facts> => ({
	releases: read({ releases, truncated: false }),
});

const run = (
	id: string,
	link: string,
	more: Partial<Facts> = {},
	types: Parameters<typeof runCheck>[3] = ["desktop-app"],
) => runCheck(playableReleaseChecks, id, link, types, more);

const latest = "https://github.com/o/r/releases/latest";

describe("isSourceAsset", () => {
	it.each([
		"project-src.zip",
		"source.tar.gz",
		"Source_Code.zip",
		"app.sources.tgz",
	])("%s is named like source", (name) => {
		expect(isSourceAsset(name)).toBe(true);
	});

	it.each([
		"app-setup.exe",
		"resource-pack.zip",
		"sourcemap-tool.exe",
		"app.dmg",
	])("%s is not", (name) => {
		expect(isSourceAsset(name)).toBe(false);
	});
});

describe("PLAY-NOT-SOURCE-RELEASE", () => {
	const check = (link: string, more: Partial<Facts>) =>
		run("PLAY-NOT-SOURCE-RELEASE", link, more);

	it("a link that is not a release is not applicable", () => {
		expect(check("https://o.github.io/r/", {})).toMatchObject({
			kind: "notApplicable",
			summary: "The Playable URL is not a link to a release.",
		});
	});

	it("the latest release with a built file is met, and names its files", () => {
		const result = check(
			latest,
			withReleases(release("v1.0", ["app-setup.exe", "app.dmg"])),
		);
		expect(result).toMatchObject({
			kind: "met",
			summary:
				"The release v1.0 carries 2 uploaded files, including a built one.",
		});
		expect(JSON.stringify(result)).toContain("app-setup.exe, app.dmg");
	});

	it("a release with no uploaded file fails: only the automatic source archives", () => {
		expect(check(latest, withReleases(release("v1.0", [])))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("automatic source code archives"),
		});
	});

	it("a repository with no release at all fails", () => {
		expect(check(latest, withReleases())).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("nothing to download"),
		});
	});

	it("a release whose files are all named like source is a warning", () => {
		expect(
			check(
				latest,
				withReleases(release("v1", ["app-src.zip", "app-source.tar.gz"])),
			),
		).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("named like source code"),
		});
	});

	it("a release with only a checksum and notes is a warning: nothing looks runnable", () => {
		expect(
			check(latest, withReleases(release("v1", ["app.sha256", "notes.md"]))),
		).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("looks like something to run"),
		});
	});

	it("a built file next to a source archive is met", () => {
		expect(
			check(latest, withReleases(release("v1", ["app-src.zip", "app.exe"])))
				.kind,
		).toBe("met");
	});

	it("the latest page skips drafts and pre-releases, as GitHub does", () => {
		const result = check(
			latest,
			withReleases(
				release("v2-beta", ["beta.exe"], { prerelease: true }),
				release("v2-draft", ["draft.exe"], { draft: true }),
				release("v1", []),
			),
		);
		expect(result).toMatchObject({ kind: "notMet" });
		expect(JSON.stringify(result)).toContain("v1");
	});

	it("the latest page with only pre-releases has nothing to show", () => {
		expect(
			check(
				latest,
				withReleases(release("v1-rc", ["a.exe"], { prerelease: true })),
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("latest-release page has no release"),
		});
	});

	it("the releases list shows the newest release, a pre-release included", () => {
		const result = check(
			"https://github.com/o/r/releases",
			withReleases(
				release("v2-beta", ["beta.exe"], { prerelease: true }),
				release("v1", []),
			),
		);
		expect(result.kind).toBe("met");
	});

	it("a tag link reads that release", () => {
		const facts = withReleases(release("v2", ["a.exe"]), release("v1", []));
		expect(check("https://github.com/o/r/releases/tag/v2", facts).kind).toBe(
			"met",
		);
		expect(check("https://github.com/o/r/releases/tag/v1", facts).kind).toBe(
			"notMet",
		);
		expect(
			check("https://github.com/o/r/releases/tag/v9", facts),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no release has the tag v9"),
		});
	});

	it("a link to an uploaded file is met when the file is there, and fails when it is not", () => {
		const facts = withReleases(release("v1", ["app.exe"]));
		expect(
			check("https://github.com/o/r/releases/download/v1/app.exe", facts),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("app.exe"),
		});
		expect(
			check("https://github.com/o/r/releases/download/v1/other.exe", facts)
				.kind,
		).toBe("notMet");
	});

	it("the releases of another repository are not read: a warning that says so", () => {
		expect(
			check(
				"https://github.com/someone/else/releases/latest",
				withReleases(release("v1", ["a.exe"])),
			),
		).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("another repository (someone/else)"),
		});
	});

	it("the same repository in another case is the same repository", () => {
		expect(
			check(
				"https://github.com/O/R/releases/latest",
				withReleases(release("v1", ["a.exe"])),
			).kind,
		).toBe("met");
	});

	it("releases that could not be read are unavailable, with the reason", () => {
		expect(
			check(latest, { releases: failed({ reason: "rate-limited" }) }),
		).toMatchObject({ kind: "unavailable", why: { reason: "rate-limited" } });
	});

	describe("a release of GitLab or Codeberg is read as GitHub's is, from the project's own releases", () => {
		/** The project is on that host, and its releases are the ones given. */
		const onHost = (
			codeUrl: string,
			link: string,
			...releases: ReleaseSummary[]
		) =>
			check(link, {
				submission: { codeUrl, playableUrl: link },
				...withReleases(...releases),
			});
		const gitlab = "https://gitlab.com/g/p";
		const codeberg = "https://codeberg.org/o/r";

		it.each([
			[gitlab, `${gitlab}/-/releases`],
			[gitlab, `${gitlab}/-/releases/v1.0`],
			[gitlab, `${gitlab}/-/releases/permalink/latest`],
			[codeberg, `${codeberg}/releases`],
			[codeberg, `${codeberg}/releases/tag/v1.0`],
			[codeberg, `${codeberg}/releases/latest`],
		])("%s: the link %s with a built file is met", (codeUrl, link) => {
			expect(
				onHost(codeUrl, link, release("v1.0", ["app-setup.exe"])),
			).toMatchObject({
				kind: "met",
				summary:
					"The release v1.0 carries 1 uploaded file, including a built one.",
			});
		});

		it("a tag link names that release, not the newest", () => {
			const releases = [
				release("v2.0", ["app-src.zip"]),
				release("v1.0", ["app-setup.exe"]),
			];
			expect(
				onHost(gitlab, `${gitlab}/-/releases/v1.0`, ...releases).kind,
			).toBe("met");
			expect(
				onHost(gitlab, `${gitlab}/-/releases/v2.0`, ...releases).kind,
			).toBe("borderline");
			expect(
				onHost(gitlab, `${gitlab}/-/releases/v9.9`, ...releases),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no release has the tag v9.9"),
			});
		});

		it("the latest link skips a pre-release, and says whose page it is when there is none", () => {
			expect(
				onHost(
					codeberg,
					`${codeberg}/releases/latest`,
					release("v2.0-rc", ["app-setup.exe"], { prerelease: true }),
					release("v1.0", ["app.dmg"]),
				),
			).toMatchObject({ summary: expect.stringContaining("release v1.0") });
			expect(onHost(codeberg, `${codeberg}/releases/latest`)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(
					"Codeberg's latest-release page has no release to show",
				),
			});
		});

		it("a file link of Codeberg is met when the release holds that file, and not otherwise", () => {
			const files = release("v1.0", ["app-setup.exe", "notes.txt"]);
			expect(
				onHost(
					codeberg,
					`${codeberg}/releases/download/v1.0/app-setup.exe`,
					files,
				),
			).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("app-setup.exe"),
			});
			expect(
				onHost(
					codeberg,
					`${codeberg}/releases/download/v1.0/missing.exe`,
					files,
				),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no uploaded file missing.exe"),
			});
		});

		it("names the host's own automatic archives when a release has no file", () => {
			const result = onHost(
				gitlab,
				`${gitlab}/-/releases`,
				release("v1.0", []),
			);
			expect(result.kind).toBe("notMet");
			expect(JSON.stringify(result)).toContain(
				"only GitLab's automatic source code archives",
			);
		});

		it("is a borderline for the releases page of another repository, or of the same name on another host", () => {
			expect(
				onHost(
					gitlab,
					"https://gitlab.com/other/thing/-/releases",
					release("v1", ["app.exe"]),
				),
			).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining("another repository (other/thing)"),
			});
			expect(
				onHost(
					"https://github.com/g/p",
					`${gitlab}/-/releases`,
					release("v1", ["app.exe"]),
				),
			).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining("another repository (g/p)"),
			});
		});
	});

	it("no web link steps aside", () => {
		expect(check("", {}).kind).toBe("notApplicable");
	});
});

describe("PLAY-ONE-PLATFORM", () => {
	const platforms = (
		link: string,
		more: Partial<Facts> = {},
		types?: Parameters<typeof runCheck>[3],
	) => run("PLAY-ONE-PLATFORM", link, more, types);

	it.each([
		["https://o.github.io/r/", "web"],
		["https://www.npmjs.com/package/hiper", "any (a package)"],
		[
			"https://play.google.com/store/apps/details?id=com.example.app",
			"android",
		],
		["https://apps.apple.com/us/app/name/id123456789", "ios"],
		["https://testflight.apple.com/join/AbCdEf12", "ios"],
		["https://apps.microsoft.com/detail/9nblggh4nns1", "windows"],
		["https://flathub.org/apps/org.example.App", "linux"],
		["https://hub.docker.com/r/library/nginx", "any (docker-hub)"],
		[
			"https://discord.com/oauth2/authorize?client_id=1234567890123456789&scope=bot",
			"web (a bot on a server)",
		],
	])("%s is %s", (link, words) => {
		expect(platforms(link)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(words),
		});
	});

	it("a release counts the platforms of its built files", () => {
		const result = platforms(
			latest,
			withReleases(
				release("v1", [
					"app.exe",
					"app.dmg",
					"app.AppImage",
					"app-src.zip",
					"app.sha256",
				]),
			),
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("windows, macos, linux"),
		});
	});

	it("an archive that names no platform is still a built file", () => {
		expect(
			platforms(latest, withReleases(release("v1", ["game.zip"]))),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("a built file (platform not named)"),
		});
	});

	it("a release with nothing built is no platform", () => {
		expect(
			platforms(latest, withReleases(release("v1", ["app-src.zip"]))).kind,
		).toBe("notMet");
		expect(platforms(latest, withReleases(release("v1", []))).kind).toBe(
			"notMet",
		);
	});

	it.each([
		"https://github.com/o/r",
		"https://www.youtube.com/watch?v=dQw4w9WgXcQ",
		"https://colab.research.google.com/drive/abc",
		"https://drive.google.com/file/d/abc/view",
	])("%s runs nowhere: it fails", (link) => {
		expect(platforms(link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("No way to run the project was found"),
		});
	});

	it("a hosted link plus a built release is two platforms: web and the release's", () => {
		const result = platforms(
			"https://o.github.io/r/",
			withReleases(release("v1", ["app.exe"])),
			["cli"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("web, windows"),
		});
	});

	describe("a hosted link that the probe showed dead is not a platform", () => {
		const site = "https://o.github.io/r/";
		const dead = (status: number) => withProbe(probeOf({ status }));

		it("a 200 answer is a web platform", () => {
			expect(platforms(site, dead(200))).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("Ways to run the project: web."),
			});
		});

		it.each([404, 410, 500, 503])(
			"status %i is no platform, and the summary says why",
			(status) => {
				const result = platforms(site, dead(status));
				expect(result).toMatchObject({
					kind: "notMet",
					summary: expect.stringContaining("does not answer"),
				});
				expect(JSON.stringify(result)).toContain("Not counted");
			},
		);

		it("a server that could not be reached from the command line is no platform", () => {
			expect(
				platforms(site, { playable: failed({ reason: "timeout" }) }).kind,
			).toBe("notMet");
			expect(
				platforms(site, {
					playable: failed({ reason: "network", detail: "ENOTFOUND" }),
				}).kind,
			).toBe("notMet");
		});

		it("a site that refused the program, an opaque answer or a protection page still counts", () => {
			const alive: Partial<Facts>[] = [
				dead(403),
				dead(429),
				withProbe(
					probeOf({ status: 403, headers: { "cf-mitigated": "challenge" } }),
				),
				withProbe(
					probeOf({ status: 404, headers: { "cf-mitigated": "challenge" } }),
				),
				{
					environment: { transport: "browser", hasToken: false },
					playable: read({
						readable: false,
						why: { reason: "browser-cors" },
						timing: secondsTo(1),
					}),
				},
				{
					environment: { transport: "browser", hasToken: false },
					playable: failed({ reason: "browser-unreachable" }),
				},
				{
					environment: { transport: "browser", hasToken: false },
					playable: failed({ reason: "network", detail: "Failed to fetch" }),
				},
			];
			for (const facts of alive) {
				expect(platforms(site, facts)).toMatchObject({
					kind: "met",
					summary: expect.stringContaining("Ways to run the project: web."),
				});
			}
		});

		it("a dead hosted link beside a built release leaves the release's platform, and says so", () => {
			const result = platforms(
				site,
				{ ...dead(404), ...withReleases(release("v1", ["app.exe"])) },
				["cli"],
			);
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("Ways to run the project: windows."),
			});
			expect(JSON.stringify(result)).toContain("it is not counted");
			expect(JSON.stringify(result)).toContain("Not counted");
		});

		it("a dead link does not change a package or a release link", () => {
			expect(
				platforms("https://www.npmjs.com/package/hiper", dead(404)).kind,
			).toBe("met");
		});
	});

	it("releases that could not be read do not matter when the link is a hosted site", () => {
		expect(
			platforms("https://o.github.io/r/", {
				releases: failed({ reason: "timeout" }),
			}).kind,
		).toBe("met");
	});

	it("releases that could not be read matter when the link is a release", () => {
		expect(
			platforms(latest, { releases: failed({ reason: "timeout" }) }),
		).toMatchObject({ kind: "unavailable" });
	});

	it("a link to one uploaded file counts that file's platform", () => {
		expect(
			platforms(
				"https://github.com/o/r/releases/download/v1/app.dmg",
				withReleases(release("v1", ["app.dmg", "app.exe"])),
			),
		).toMatchObject({ kind: "met", summary: expect.stringContaining("macos") });
	});

	it.each([
		"https://gitlab.com/g/p/-/releases",
		"https://gitlab.com/g/p/-/releases/v1",
		"https://codeberg.org/o/r/releases",
		"https://codeberg.org/o/r/releases/tag/v1",
	])("the release at %s gives the platforms of its built files", (link) => {
		expect(
			platforms(link, withReleases(release("v1", ["app.dmg", "app.exe"]))),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("macos"),
		});
	});

	it("a GitLab link with files named without an extension is read from the names", () => {
		expect(
			platforms(
				"https://gitlab.com/g/p/-/releases",
				withReleases(release("v1", ["Windows x64 ZIP"])),
			),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("windows"),
		});
	});

	it("no web link steps aside", () => {
		expect(platforms("").kind).toBe("notApplicable");
	});
});
