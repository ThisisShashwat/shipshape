import { describe, expect, it } from "vitest";
import { parseGitmodules } from "./gitmodules.ts";

describe("parseGitmodules", () => {
	it("reads the name, path and url of each submodule, as git writes them", () => {
		const text =
			'[submodule "lib/a"]\n\tpath = lib/a\n\turl = https://github.com/o/a.git\n[submodule "lib/b"]\n\tpath = lib/b\n\turl = https://github.com/o/b.git\n';
		expect(parseGitmodules(text)).toEqual([
			{ name: "lib/a", path: "lib/a", url: "https://github.com/o/a.git" },
			{ name: "lib/b", path: "lib/b", url: "https://github.com/o/b.git" },
		]);
	});

	it("reads a file with Windows line ends, spaces instead of tabs and extra settings", () => {
		const text =
			'[submodule "x"]\r\n  path=vendor/x\r\n  url =   git@github.com:o/x.git  \r\n  branch = main\r\n';
		expect(parseGitmodules(text)).toEqual([
			{ name: "x", path: "vendor/x", url: "git@github.com:o/x.git" },
		]);
	});

	it("skips comments, blank lines and sections that are not submodules", () => {
		const text =
			'# a note\n; another\n\n[core]\n\tpath = ignored\n[submodule "s"]\n\t# inside\n\tpath = s\n';
		expect(parseGitmodules(text)).toEqual([{ name: "s", path: "s" }]);
	});

	it("keeps a block that lacks a url or a path, so a missing address can be noticed", () => {
		expect(parseGitmodules('[submodule "s"]\n\tpath = s\n')).toEqual([
			{ name: "s", path: "s" },
		]);
		expect(
			parseGitmodules('[submodule "s"]\n\turl = https://x.org/r\n'),
		).toEqual([{ name: "s", url: "https://x.org/r" }]);
	});

	it("is empty for an empty file or one without submodules", () => {
		expect(parseGitmodules("")).toEqual([]);
		expect(parseGitmodules("[core]\n\tfoo = bar\n")).toEqual([]);
	});
});
