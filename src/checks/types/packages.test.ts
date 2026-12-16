// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { ProjectType } from "../../model/project-type.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, read, treeOf } from "../test-facts.ts";
import { packageChecks } from "./packages.ts";
import {
	filesOf,
	registryMissing,
	registryOf,
	registryUnread,
} from "./test-registry.ts";
import { noReleases, release } from "./test-releases.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
	types: ProjectType[] = ["cli"],
): Outcome => runCheck(packageChecks, id, playableUrl, types, more);

const npmPage = "https://www.npmjs.com/package/tool";
const releasesPage = "https://github.com/o/r/releases";

describe("CLI-RELEASE", () => {
	it.each(["", "not a link"])("steps aside for %j", (link) => {
		expect(run("CLI-RELEASE", link).kind).toBe("notApplicable");
	});

	it.each([
		[npmPage, "npm"],
		["https://pypi.org/project/tool/", "PyPI"],
		["https://crates.io/crates/tool", "crates.io"],
		["https://rubygems.org/gems/tool", "RubyGems"],
		["https://formulae.brew.sh/formula/tool", "Homebrew"],
		["https://aur.archlinux.org/packages/tool", "the Arch User Repository"],
	])("is met for a package page: %s", (link, label) => {
		expect(run("CLI-RELEASE", link)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(label),
		});
	});

	it("is met for a release with a build for one platform", () => {
		expect(
			run("CLI-RELEASE", releasesPage, release(["tool-linux-x64.tar.gz"])),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("Linux"),
		});
	});

	it("is borderline for a built file that names no system, and not met for source only or no release", () => {
		expect(run("CLI-RELEASE", releasesPage, release(["tool.zip"])).kind).toBe(
			"borderline",
		);
		expect(
			run("CLI-RELEASE", releasesPage, release(["tool-source.zip"])).kind,
		).toBe("notMet");
		expect(run("CLI-RELEASE", releasesPage, noReleases).kind).toBe("notMet");
	});

	it("is unavailable when the releases could not be read", () => {
		expect(
			run("CLI-RELEASE", releasesPage, {
				releases: failed({ reason: "rate-limited" }),
			}).kind,
		).toBe("unavailable");
	});

	it.each([
		["https://o.github.io/r/", "a web page on o.github.io"],
		["https://github.com/o/r", "a repository page"],
		["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "a video"],
	])("is not met for %s", (link, described) => {
		expect(run("CLI-RELEASE", link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(described),
		});
	});
});

describe("LIB-RELEASE", () => {
	const lib = (link: string) => run("LIB-RELEASE", link, {}, ["library"]);

	it("steps aside when there is no web link", () => {
		expect(lib("").kind).toBe("notApplicable");
	});

	it.each([
		npmPage,
		"https://pypi.org/project/tool/",
		"https://crates.io/crates/tool",
		"https://pub.dev/packages/tool",
	])("is met for a package page: %s", (link) => {
		expect(lib(link).kind).toBe("met");
	});

	it.each([
		["https://docs.arduino.cc/libraries/tool/", "the Arduino Library Manager"],
		[
			"https://www.arduino.cc/reference/en/libraries/tool/",
			"the Arduino Library Manager",
		],
		[
			"https://registry.platformio.org/libraries/o/tool",
			"the PlatformIO Registry",
		],
	])("is met for an Arduino library's page: %s", (link, label) => {
		expect(lib(link)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(label),
		});
	});

	it.each([
		[releasesPage, "a releases page"],
		["https://github.com/o/r", "a repository page"],
		["https://o.github.io/r/", "a web page on o.github.io"],
	])("is not met for %s", (link, described) => {
		expect(lib(link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(described),
		});
	});
});

describe("PKG-EXISTS", () => {
	it("steps aside when there is no web link, and when the link is not a package page", () => {
		expect(run("PKG-EXISTS", "").kind).toBe("notApplicable");
		expect(run("PKG-EXISTS", releasesPage).kind).toBe("notApplicable");
		expect(run("PKG-EXISTS", "https://o.github.io/r/").kind).toBe(
			"notApplicable",
		);
	});

	it("is met when the registry has the package, with the registry's answer as evidence", () => {
		expect(run("PKG-EXISTS", npmPage, registryOf())).toMatchObject({
			kind: "met",
			summary: "npm has a package named tool.",
			evidence: [
				{
					label: "Registry answer",
					value: "npm answered 200 for tool",
					url: "https://github.com/o/r",
				},
			],
		});
	});

	it("is not met when the registry says there is no such package", () => {
		expect(run("PKG-EXISTS", npmPage, registryMissing())).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no package named tool"),
		});
	});

	it("is unavailable, never met, for a package host shipshape does not look up", () => {
		const outcome = run("PKG-EXISTS", "https://rubygems.org/gems/tool");
		expect(outcome).toMatchObject({
			kind: "unavailable",
			why: {
				reason: "invalid-link",
				detail: expect.stringContaining("RubyGems"),
			},
			summary: expect.stringContaining("open the link"),
		});
	});

	it.each([
		[{ reason: "browser-cors" } as const],
		[{ reason: "rate-limited", service: "crates.io" } as const],
		[{ reason: "timeout" } as const],
	])("is unavailable when the registry could not be read: %j", (why) => {
		expect(run("PKG-EXISTS", npmPage, registryUnread(why))).toMatchObject({
			kind: "unavailable",
			why,
		});
	});
});

describe("PKG-LINKED", () => {
	const linked = (links: { field: string; url: string }[]) =>
		run("PKG-LINKED", npmPage, registryOf({ links }));

	it.each([
		[
			[{ field: "repository", url: "git+https://github.com/o/r.git" }],
			"repository",
		],
		[[{ field: "homepage", url: "https://github.com/o/r#readme" }], "homepage"],
		[
			[
				{ field: "Documentation", url: "https://docs.example" },
				{ field: "Source", url: "https://github.com/O/R" },
			],
			"Source",
		],
		[[{ field: "homepage", url: "https://o.github.io/r/" }], "homepage"],
	])("is met when a link names the repository: %j", (links, field) => {
		expect(linked(links)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(`${field} link`),
		});
	});

	it("is not met when no link names it, and says what links the package gives", () => {
		expect(
			linked([{ field: "homepage", url: "https://github.com/other/thing" }]),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("None of the package's links"),
			evidence: [
				{ label: "Code URL" },
				{
					label: "Links in the package",
					value: "homepage: https://github.com/other/thing",
				},
			],
		});
	});

	it("is not met, and says so, when the package gives no link at all", () => {
		expect(linked([])).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("gives no link"),
			evidence: [{}, { value: "none" }],
		});
	});

	it("steps aside when the package is not there, the Code URL is not a repository, or the link is not a package", () => {
		expect(run("PKG-LINKED", npmPage, registryMissing()).kind).toBe(
			"notApplicable",
		);
		expect(
			run("PKG-LINKED", npmPage, {
				...registryOf(),
				submission: {
					codeUrl: "not a link",
					playableUrl: npmPage,
				},
				code: { ok: false, problem: "not-a-url" },
			}).kind,
		).toBe("notApplicable");
		expect(run("PKG-LINKED", releasesPage).kind).toBe("notApplicable");
	});

	it("is unavailable when the registry could not be read or is not looked up", () => {
		expect(
			run("PKG-LINKED", npmPage, registryUnread({ reason: "browser-cors" }))
				.kind,
		).toBe("unavailable");
		expect(run("PKG-LINKED", "https://rubygems.org/gems/tool").kind).toBe(
			"unavailable",
		);
	});
});

describe("CLI-ENTRY", () => {
	const entry = (more: Partial<Facts>, link = releasesPage) =>
		run("CLI-ENTRY", link, more);

	it("is met by the commands the registry lists, and says so", () => {
		expect(
			entry({ ...registryOf({ commands: ["tool"] }), ...filesOf({}) }, npmPage),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("the published package"),
		});
	});

	it("is met by a bin in package.json, a script in pyproject.toml, and a Cargo program", () => {
		expect(
			entry(filesOf({ "package.json": '{"name":"t","bin":{"t":"a.js"}}' })),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("package.json"),
		});
		expect(
			entry(
				filesOf({
					"pyproject.toml": '[project.scripts]\ntool = "t.cli:main"\n',
				}),
			),
		).toMatchObject({ kind: "met" });
		expect(
			entry({
				...filesOf({ "Cargo.toml": '[package]\nname = "tool"\n' }),
				tree: read(treeOf("src/main.rs", "Cargo.toml")),
			}),
		).toMatchObject({ kind: "met", summary: expect.stringContaining("tool") });
	});

	it("is met by the manifest even when the registry could not be read", () => {
		expect(
			entry(
				{
					...registryUnread({ reason: "browser-cors" }),
					...filesOf({ "package.json": '{"name":"t","bin":"cli.js"}' }),
				},
				npmPage,
			).kind,
		).toBe("met");
	});

	it("is not met when the manifests read declare no command", () => {
		expect(
			entry(
				filesOf({
					"package.json": '{"name":"t"}',
					"pyproject.toml": '[project]\nname = "t"\n',
				}),
			),
		).toMatchObject({
			kind: "notMet",
			evidence: [
				{ label: "Manifests read", value: "package.json; pyproject.toml" },
				{},
			],
		});
	});

	it("is not met when the registry lists none and no manifest was read", () => {
		expect(
			entry({ ...registryOf({ commands: [] }), ...filesOf({}) }, npmPage),
		).toMatchObject({
			kind: "notMet",
			evidence: [{ value: "none" }, { value: "none" }],
		});
	});

	it("steps aside when there is no manifest and the link is not a package page", () => {
		expect(entry(filesOf({}))).toMatchObject({ kind: "notApplicable" });
	});

	it("steps aside for a program built with CMake or make: it is not a package", () => {
		expect(
			entry(
				filesOf({
					"CMakeLists.txt": "add_executable(tool main.cpp)\n",
					Makefile: "all:\n\tcc -o tool main.c\n",
				}),
			),
		).toMatchObject({ kind: "notApplicable" });
	});

	it("steps aside when the only package.json is private release tooling", () => {
		expect(
			entry(
				filesOf({
					"CMakeLists.txt": "add_executable(tool main.cpp)\n",
					"package.json":
						'{"name":"tool","private":true,"devDependencies":{"semantic-release":"^26"}}',
				}),
			),
		).toMatchObject({ kind: "notApplicable" });
	});

	it("still reads the command a private package.json declares", () => {
		expect(
			entry(
				filesOf({
					"package.json": '{"name":"t","private":true,"bin":{"t":"cli.js"}}',
				}),
			),
		).toMatchObject({ kind: "met" });
	});

	it("is still not met when a real package manifest sits beside a private package.json", () => {
		expect(
			entry(
				filesOf({
					"package.json": '{"name":"root","private":true}',
					"pyproject.toml": '[project]\nname = "t"\n',
				}),
			),
		).toMatchObject({ kind: "notMet" });
	});

	it("is unavailable when the manifests could not be read and nothing else decides", () => {
		expect(entry({ files: failed({ reason: "rate-limited" }) })).toMatchObject({
			kind: "unavailable",
			summary: expect.stringContaining("manifests"),
		});
	});

	it("does not call a Code URL that is no repository a failure to read", () => {
		expect(
			entry({
				files: failed({ reason: "invalid-link", detail: "not a repository" }),
			}).kind,
		).toBe("notApplicable");
	});
});
