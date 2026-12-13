import { describe, expect, it } from "vitest";
import type { FileTexts, TreeFacts } from "../model/github.ts";
import {
	entryFilesToRead,
	pyprojectTexts,
	reexportedFilesToRead,
} from "./exports.ts";

const tree = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({ path, type: "blob" as const })),
	truncated: false,
	empty: false,
});
const file = (text: string) => ({ ok: true as const, text, truncated: false });

describe("entryFilesToRead", () => {
	it("takes the source behind the built main and types of package.json", () => {
		const files: FileTexts = {
			"package.json": file(
				'{"main":"dist/index.js","types":"dist/index.d.ts","exports":{".":{"import":"./dist/index.mjs","types":"./dist/index.d.ts"},"./package.json":"./package.json"}}',
			),
		};
		expect(
			entryFilesToRead(
				files,
				tree("src/index.ts", "src/util.ts", "dist/index.js"),
			),
		).toEqual(["src/index.ts"]);
	});

	it("takes a built path itself when its source is not in the repository, and ignores a path the tree lacks", () => {
		const files: FileTexts = {
			"package.json": file('{"main":"lib/main.js","module":"missing.js"}'),
		};
		expect(entryFilesToRead(files, tree("lib/main.js"))).toEqual([
			"lib/main.js",
		]);
	});

	it("falls back to the usual index file with no package.json, and reads at most three", () => {
		expect(
			entryFilesToRead(
				{},
				tree("src/index.js", "index.js", "lib/index.js", "src/index.ts"),
			),
		).toEqual(["src/index.ts", "src/index.js", "index.js"]);
	});

	it("takes the Python package it is told the project names, or the shallowest __init__.py", () => {
		expect(
			entryFilesToRead(
				{},
				tree("my_tool/__init__.py", "tests/__init__.py", "other/__init__.py"),
				"my_tool",
			),
		).toEqual(["my_tool/__init__.py"]);
		expect(
			entryFilesToRead(
				{},
				tree(
					"tests/__init__.py",
					"src/pkg/__init__.py",
					"pkg/sub/deep/__init__.py",
				),
			),
		).toEqual(["src/pkg/__init__.py"]);
		expect(
			entryFilesToRead({}, tree("src/poet_lib/__init__.py"), "poet_lib"),
		).toEqual(["src/poet_lib/__init__.py"]);
	});

	it("falls back to the shallowest __init__.py when the named package has no folder", () => {
		expect(
			entryFilesToRead({}, tree("pkg/__init__.py"), "something_else"),
		).toEqual(["pkg/__init__.py"]);
	});

	it("takes a Rust crate's src/lib.rs, and nothing for a repository with no entry file", () => {
		expect(entryFilesToRead({}, tree("src/lib.rs", "src/main.rs"))).toEqual([
			"src/lib.rs",
		]);
		expect(entryFilesToRead({}, tree("README.md", "docs/guide.md"))).toEqual(
			[],
		);
	});
});

describe("pyprojectTexts", () => {
	it("is the text of every pyproject.toml that was read, in any folder and any case", () => {
		const files: FileTexts = {
			"package.json": file("{}"),
			"pyproject.toml": file("[project]\n"),
			"tools/PyProject.toml": file("[tool.poetry]\n"),
			"other/pyproject.toml": { ok: false, why: { reason: "not-found" } },
		};
		expect(pyprojectTexts(files)).toEqual(["[project]\n", "[tool.poetry]\n"]);
	});

	it("is empty for a project with none, so nothing needs parsing", () => {
		expect(pyprojectTexts({ "package.json": file("{}") })).toEqual([]);
		expect(pyprojectTexts({})).toEqual([]);
	});
});

describe("reexportedFilesToRead", () => {
	const entry = (text: string, path = "src/index.ts"): FileTexts => ({
		[path]: file(text),
	});

	it("follows export * from a relative path to the file in the repository", () => {
		expect(
			reexportedFilesToRead(
				entry("export * from './VStack'\nexport * from \"./util/math\"\n"),
				tree("src/index.ts", "src/VStack.tsx", "src/util/math/index.ts"),
			),
		).toEqual(["src/VStack.tsx", "src/util/math/index.ts"]);
	});

	it("resolves parent folders, and an export * as name", () => {
		expect(
			reexportedFilesToRead(
				entry("export * as tools from '../lib/tools.js'", "src/core/index.ts"),
				tree("src/lib/tools.js"),
			),
		).toEqual(["src/lib/tools.js"]);
	});

	it("skips a package import, a file that is not there, a file already read and a comment", () => {
		expect(
			reexportedFilesToRead(
				{
					...entry(
						"export * from 'react'\nexport * from './gone'\nexport * from './index'\n// export * from './old'\n",
					),
				},
				tree("src/index.ts", "src/old.ts"),
			),
		).toEqual([]);
	});

	it("reads at most four, and none from an unreadable file", () => {
		const text = ["a", "b", "c", "d", "e"]
			.map((n) => `export * from './${n}'`)
			.join("\n");
		expect(
			reexportedFilesToRead(
				entry(text),
				tree(...["a", "b", "c", "d", "e"].map((n) => `src/${n}.ts`)),
			),
		).toHaveLength(4);
		expect(
			reexportedFilesToRead(
				{ "src/index.ts": { ok: false, why: { reason: "timeout" } } },
				tree("src/a.ts"),
			),
		).toEqual([]);
	});
});
