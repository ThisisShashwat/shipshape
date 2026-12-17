import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import type { Outcome } from "../model/outcome.ts";
import type { ProjectType } from "../model/project-type.ts";
import { codeChecks } from "./code.ts";
import {
	contextOf,
	failed,
	fullSubmission,
	read,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// All facts here are hand-made (synthetic).
function outcome(
	id: string,
	overrides: Parameters<typeof contextOf>[0] = {},
): Outcome {
	const check = codeChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(contextOf(overrides));
}

const withCodeUrl = (codeUrl: string, chosen: ProjectType[] = []) => ({
	submission: { ...fullSubmission, codeUrl },
	types: {
		detected: chosen,
		chosen,
		overridden: false,
		signals: [],
		confidence: "high" as const,
	},
});

const evidenceText = (o: Outcome) =>
	"evidence" in o
		? o.evidence.map((e) => `${e.label}: ${e.value}`).join("\n")
		: "";

describe("CODE-URL-VALID", () => {
	it("a plain repository link is met and names the repository", () => {
		const result = outcome(
			"CODE-URL-VALID",
			withCodeUrl("https://github.com/o/r"),
		);
		expect(result.kind).toBe("met");
		expect(result).toMatchObject({
			summary: "The Code URL names the repository o/r.",
		});
		expect(evidenceText(result)).toContain("Repository: o/r");
	});

	it.each([
		["http://github.com/o/r", "read it as https"],
		["https://github.com/o/r/tree/main/src", "went deeper than the repository"],
		["https://github.com/o/r.git", "ended in .git"],
		["git@github.com:o/r.git", "SSH address"],
	])("%s is met, with a note on what shipshape changed", (url, note) => {
		const result = outcome("CODE-URL-VALID", withCodeUrl(url));
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("Note:");
		expect(evidenceText(result)).toContain(note);
	});

	it.each([
		["", "The Code URL is empty."],
		["github.com/o/r", "does not start with https://"],
		["ftp://example.com/o/r", "not a web link"],
		["not a link at all", "not a web link"],
		["https://github.com/octocat", "profile page"],
		["https://gist.github.com/octocat/abc123", "gist"],
		["https://octocat.github.io/site", "github.io site"],
		["https://raw.githubusercontent.com/o/r/main/a.py", "one raw file"],
		["https://github.com/o/r/archive/main.zip", "ZIP or other archive"],
	])("%j is not met: %s", (url, words) => {
		const result = outcome("CODE-URL-VALID", withCodeUrl(url));
		expect(result.kind).toBe("notMet");
		expect(result).toMatchObject({ summary: expect.stringContaining(words) });
		expect(evidenceText(result)).toContain("Code URL:");
	});

	it("a link with no scheme suggests the one with https", () => {
		const result = outcome("CODE-URL-VALID", withCodeUrl("github.com/o/r"));
		expect(evidenceText(result)).toContain(
			"Did you mean: https://github.com/o/r",
		);
	});

	it("names the service of a page that is not a repository", () => {
		const result = outcome(
			"CODE-URL-VALID",
			withCodeUrl("https://drive.google.com/drive/folders/abc"),
		);
		expect(result.kind).toBe("notMet");
		expect(result).toMatchObject({
			summary: expect.stringMatching(
				/This page \(.+\) is not a code repository\./,
			),
		});
	});

	it("a pull request link is met for a contribution, not met for another type, borderline when the type is not known", () => {
		const url = "https://github.com/o/r/pull/7";
		expect(
			outcome("CODE-URL-VALID", withCodeUrl(url, ["contribution"])).kind,
		).toBe("met");
		expect(outcome("CODE-URL-VALID", withCodeUrl(url, ["web-app"])).kind).toBe(
			"notMet",
		);
		expect(outcome("CODE-URL-VALID", withCodeUrl(url, [])).kind).toBe(
			"borderline",
		);
	});
});

describe("CODE-HOST", () => {
	it("GitHub is met", () => {
		const result = outcome("CODE-HOST", withCodeUrl("https://github.com/o/r"));
		expect(result).toMatchObject({
			kind: "met",
			summary: "The code is on GitHub.",
		});
		expect(evidenceText(result)).toContain("Host: github.com");
	});

	it("GitLab and Codeberg are met, and read as GitHub is", () => {
		const result = outcome(
			"CODE-HOST",
			withCodeUrl("https://gitlab.com/group/project"),
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The code is on GitLab.",
		});
		expect(evidenceText(result)).toContain("Host: gitlab.com");
		expect(
			outcome("CODE-HOST", withCodeUrl("https://codeberg.org/o/r")),
		).toMatchObject({ kind: "met", summary: "The code is on Codeberg." });
	});

	it.each([
		["https://bitbucket.org/o/r", "Bitbucket"],
		["https://git.sr.ht/~o/r", "SourceHut"],
	])(
		"%s is met, and says shipshape reads GitHub, GitLab and Codeberg only for now",
		(url, name) => {
			const result = outcome("CODE-HOST", withCodeUrl(url));
			expect(result.kind).toBe("met");
			expect(result).toMatchObject({
				summary: expect.stringContaining(`on ${name}`),
			});
			expect(result).toMatchObject({
				summary: expect.stringContaining(
					"GitHub, GitLab and Codeberg only for now",
				),
			});
		},
	);

	it("a host shipshape does not know is borderline: taken for a self-hosted one", () => {
		const result = outcome(
			"CODE-HOST",
			withCodeUrl("https://git.example.org/o/r"),
		);
		expect(result.kind).toBe("borderline");
		expect(result).toMatchObject({
			summary: expect.stringContaining("self-hosted"),
		});
	});

	it.each([
		["https://drive.google.com/drive/folders/abc"],
		["https://github.com/o/r/archive/main.zip"],
	])("%s is not a repository on a code host: not met", (url) => {
		expect(outcome("CODE-HOST", withCodeUrl(url)).kind).toBe("notMet");
	});

	it.each([[""], ["https://github.com/octocat"], ["not a link"]])(
		"%j: the link problem belongs to the rule above, so this one is not applicable",
		(url) => {
			expect(outcome("CODE-HOST", withCodeUrl(url)).kind).toBe("notApplicable");
		},
	);
});

describe("CODE-PUBLIC", () => {
	it("a public repository is met", () => {
		const result = outcome("CODE-PUBLIC", { repo: read(repoFacts()) });
		expect(result).toMatchObject({
			kind: "met",
			summary: "The repository is public.",
		});
		expect(evidenceText(result)).toContain("Visibility: public");
	});

	it("a repository that moved is met, with the new name and the advice to update the link", () => {
		const result = outcome("CODE-PUBLIC", {
			repo: read(repoFacts({ fullName: "o/new", movedFrom: "o/old" })),
		});
		expect(result.kind).toBe("met");
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"moved from o/old to o/new: update the link",
			),
		});
	});

	it("an archived repository is still public, with a note", () => {
		const result = outcome("CODE-PUBLIC", {
			repo: read(repoFacts({ archived: true })),
		});
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("archived");
	});

	it("a private repository (seen with a token) is not met", () => {
		const result = outcome("CODE-PUBLIC", {
			repo: read(repoFacts({ private: true })),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The repository is private.",
		});
	});

	it("a disabled repository is not met", () => {
		expect(
			outcome("CODE-PUBLIC", { repo: read(repoFacts({ disabled: true })) })
				.kind,
		).toBe("notMet");
	});

	it("404 is not met, and the wording names both a private repository and a typo", () => {
		const result = outcome("CODE-PUBLIC", {
			repo: failed({ reason: "not-found" }),
		});
		expect(result.kind).toBe("notMet");
		expect(result).toMatchObject({
			summary: expect.stringMatching(/private, or the link has a typo/),
		});
	});

	it("a refusal is not met", () => {
		expect(
			outcome("CODE-PUBLIC", { repo: failed({ reason: "forbidden" }) }).kind,
		).toBe("notMet");
	});

	it("a rate limit is unavailable, with the reset time in the words", () => {
		const why: Why = {
			reason: "rate-limited",
			resetAt: "2026-12-12T13:00:00.000Z",
		};
		const result = outcome("CODE-PUBLIC", { repo: failed(why) });
		expect(result).toMatchObject({
			kind: "unavailable",
			why,
			summary: expect.stringContaining("2026-12-12 13:00 UTC"),
		});
	});

	it.each<Why>([
		{ reason: "timeout" },
		{ reason: "network", detail: "ENOTFOUND" },
		{ reason: "unsupported-host", host: "gitlab.com" },
	])("%j is unavailable with that reason", (why) => {
		expect(outcome("CODE-PUBLIC", { repo: failed(why) })).toMatchObject({
			kind: "unavailable",
			why,
		});
	});

	it("a Code URL that is no repository link is the other rule's to report", () => {
		expect(
			outcome("CODE-PUBLIC", {
				repo: failed({ reason: "invalid-link", detail: "not a link" }),
			}).kind,
		).toBe("notApplicable");
	});

	it("stops loudly when the repository was not gathered", () => {
		expect(() => outcome("CODE-PUBLIC", { repo: undefined })).toThrow(
			/was not gathered/,
		);
	});
});

describe("CODE-NOT-EMPTY", () => {
	const tree = (...paths: string[]) => ({ tree: read(treeOf(...paths)) });

	it("a repository with source files is met, and shows the languages", () => {
		const result = outcome(
			"CODE-NOT-EMPTY",
			tree("README.md", "app.py", "util.py", "index.html"),
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The repository holds 3 project files.",
		});
		expect(evidenceText(result)).toContain("Python 2");
	});

	it("an empty repository is not met", () => {
		const result = outcome("CODE-NOT-EMPTY", {
			tree: read({ entries: [], truncated: false, empty: true }),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("empty"),
		});
	});

	it.each([
		[["README.md"]],
		[["README.md", "LICENSE", ".gitignore"]],
		[[".github/workflows/ci.yml", "README.md"]],
	])("%j is not met: nothing beyond the usual files", (paths) => {
		expect(outcome("CODE-NOT-EMPTY", tree(...paths)).kind).toBe("notMet");
	});

	it("files nobody recognises are borderline, and the files are shown", () => {
		const result = outcome(
			"CODE-NOT-EMPTY",
			tree("README.md", "notes.txt", "photo.jpg"),
		);
		expect(result.kind).toBe("borderline");
		expect(evidenceText(result)).toContain("notes.txt, photo.jpg");
	});

	it("a hardware project with a PCB file and no source code is met", () => {
		expect(
			outcome("CODE-NOT-EMPTY", tree("README.md", "board.kicad_pcb")).kind,
		).toBe("met");
	});

	// A data pack is function and JSON files: 37 of 59 saved repositories with a pack.mcmeta were told that none look like code.
	it("a Minecraft data pack is met, and shows its functions as source files", () => {
		const result = outcome(
			"CODE-NOT-EMPTY",
			tree(
				"README.md",
				"pack.mcmeta",
				"data/pack/function/tick.mcfunction",
				"data/pack/recipe/coal_ore.json",
			),
		);
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("mcfunction 1");
	});

	// A Ren'Py visual novel is `.rpy` scripts and pictures: 7 of 13 saved repositories with `.rpy` files were told that none look like code.
	it("a Ren'Py visual novel is met, and shows its scripts as source files", () => {
		const result = outcome(
			"CODE-NOT-EMPTY",
			tree(
				"README.md",
				"game/script.rpy",
				"game/gui.rpy",
				"game/images/bg room.png",
				"game/audio/theme.ogg",
			),
		);
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("Ren'Py 2");
	});

	// A Windows tool of PowerShell and batch scripts: 6 of 1,604 saved repositories were told that none look like code.
	it("a repository of PowerShell and batch scripts is met, and shows them as source files", () => {
		const result = outcome(
			"CODE-NOT-EMPTY",
			tree("README.md", "Install.ps1", "Modules/Tools.psm1", "run.bat"),
		);
		expect(result.kind).toBe("met");
		expect(evidenceText(result)).toContain("PowerShell 2, Batch 1");
	});

	it("a data pack of recipes only is met", () => {
		expect(
			outcome(
				"CODE-NOT-EMPTY",
				tree("README.md", "pack.mcmeta", "data/pack/recipe/coal_ore.json"),
			).kind,
		).toBe("met");
	});

	it("a list that GitHub cut is met with a note, even when the part seen is only boilerplate or unrecognised", () => {
		const cut = (paths: string[]) => ({
			tree: read({ ...treeOf(...paths), truncated: true }),
		});
		expect(outcome("CODE-NOT-EMPTY", cut(["README.md"])).kind).toBe("met");
		expect(
			outcome("CODE-NOT-EMPTY", cut(["README.md", "notes.txt"])).kind,
		).toBe("met");
	});

	it("an unreadable list is unavailable, and an invalid link steps aside", () => {
		expect(
			outcome("CODE-NOT-EMPTY", { tree: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
		expect(
			outcome("CODE-NOT-EMPTY", {
				tree: failed({ reason: "invalid-link", detail: "x" }),
			}).kind,
		).toBe("notApplicable");
	});
});
