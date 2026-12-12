import { describe, expect, it } from "vitest";
import type { FileTexts, TreeFacts } from "../model/github.ts";
import {
	entryFilesToRead,
	exportedNames,
	namesIn,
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

	it("takes a Python package named in pyproject.toml, or the shallowest __init__.py", () => {
		const named: FileTexts = {
			"pyproject.toml": file('[project]\nname = "my-tool"\n'),
		};
		expect(
			entryFilesToRead(
				named,
				tree("my_tool/__init__.py", "tests/__init__.py", "other/__init__.py"),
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
			entryFilesToRead(
				{ "pyproject.toml": file('[tool.poetry]\nname = "Poet-Lib"\n') },
				tree("src/poet_lib/__init__.py"),
			),
		).toEqual(["src/poet_lib/__init__.py"]);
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

describe("exportedNames, JavaScript and TypeScript", () => {
	const names = (text: string) => exportedNames("src/index.ts", text);

	it("reads declarations of every kind, and default declarations with a name", () => {
		expect(
			names(
				[
					"export function a() {}",
					"export async function b() {}",
					"export class C {}",
					"export const d = 1;",
					"export let e;",
					"export interface F {}",
					"export type G = string;",
					"export enum H {}",
					"export declare function i(): void;",
					"export default function j() {}",
					"export abstract class K {}",
				].join("\n"),
			),
		).toEqual(["a", "b", "C", "d", "e", "F", "G", "H", "i", "j", "K"]);
	});

	it("reads export lists, renames and type exports, without default", () => {
		expect(
			names(
				"export { a, b as c, type D, default as e, default };\nexport type { F };",
			),
		).toEqual(["a", "c", "D", "e", "F"]);
	});

	it("reads CommonJS exports", () => {
		expect(
			names(
				"exports.a = 1;\nmodule.exports.b = 2;\nmodule.exports = { c, d: x, e };",
			),
		).toEqual(["a", "b", "c", "d", "e"]);
	});

	it("ignores comments and names once", () => {
		expect(
			names(
				"// export function hidden() {}\n/* export const also = 1 */\nexport const a = 1;\nexport { a };",
			),
		).toEqual(["a"]);
	});

	it("finds none in a file with no named exports", () => {
		expect(
			names("export * from './x';\nexport default {};\nconst a = 1;"),
		).toEqual([]);
	});
});

describe("exportedNames, Python", () => {
	const names = (text: string) => exportedNames("pkg/__init__.py", text);

	it("takes __all__ when there is one", () => {
		expect(
			names('__all__ = ["a", \'b\']\n__all__ += ["c"]\ndef hidden(): pass\n'),
		).toEqual(["a", "b", "c"]);
	});

	it("takes public functions, classes and relative imports when there is no __all__", () => {
		expect(
			names(
				[
					"from .core import run, Config as Settings",
					"from ._private import _secret",
					"from .more import (",
					"    first,",
					"    second,",
					")",
					"import os",
					"def helper(): pass",
					"async def fetch(): pass",
					"class Client: pass",
					"def _internal(): pass",
					"    def nested(): pass",
				].join("\n"),
			),
		).toEqual([
			"helper",
			"fetch",
			"Client",
			"run",
			"Settings",
			"first",
			"second",
		]);
	});
});

describe("exportedNames, Rust and other files", () => {
	it("reads public items and re-exports, not private or crate-visible ones", () => {
		expect(
			exportedNames(
				"src/lib.rs",
				[
					"pub fn run() {}",
					"pub struct Config;",
					"pub async fn fetch() {}",
					"pub(crate) fn hidden() {}",
					"fn private() {}",
					"pub enum Kind {}",
					"pub trait Tool {}",
					"pub use crate::core::{Parser, Builder as B};",
					"pub use other::Thing;",
					"pub use everything::*;",
					"// pub fn commented() {}",
				].join("\n"),
			),
		).toEqual([
			"run",
			"Config",
			"fetch",
			"Kind",
			"Tool",
			"Parser",
			"B",
			"Thing",
		]);
	});

	it("gives nothing for a file type it does not read", () => {
		expect(exportedNames("README.md", "export function a() {}")).toEqual([]);
		expect(exportedNames("main.go", "func Run() {}")).toEqual([]);
	});
});

describe("namesIn", () => {
	it("finds the names a text mentions as whole identifiers, with the case kept", () => {
		expect(
			namesIn(
				["run", "Run", "runAll", "$el"],
				"Call `run()` then runAll; use $el.",
			),
		).toEqual(["run", "runAll", "$el"]);
	});

	it("does not find a name inside a longer word", () => {
		expect(namesIn(["run"], "running, rerun and run_all")).toEqual([]);
	});
});
