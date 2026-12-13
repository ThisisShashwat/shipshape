import { describe, expect, it } from "vitest";
import type { FileTexts, TreeFacts } from "../model/github.ts";
import {
	cargoCommands,
	declaredCommands,
	goCommands,
	hasPackageManifest,
	packageJsonCommands,
	pyprojectCommands,
	setupCfgCommands,
	setupPyCommands,
} from "./commands.ts";

const tree = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({ path, type: "blob" as const })),
	truncated: false,
	empty: false,
});

describe("packageJsonCommands", () => {
	it.each([
		['{"name":"t","bin":{"t":"a.js","u":"b.js"}}', ["t", "u"]],
		['{"name":"t","bin":"cli.js"}', ["t"]],
		['{"name":"@s/tool","bin":"cli.js"}', ["tool"]],
		['{"name":"t","bin":{}}', []],
		['{"name":"t","bin":""}', []],
		['{"name":"t"}', []],
		["not json", []],
		["[]", []],
	])("%s", (text, expected) => {
		expect(packageJsonCommands(text)).toEqual(expected);
	});
});

describe("pyprojectCommands", () => {
	it("reads [project.scripts], [project.gui-scripts] and Poetry's scripts", () => {
		const text = [
			"[project]",
			'name = "t"',
			"[project.scripts]",
			'tool = "t.cli:main"',
			"[project.gui-scripts]",
			'tool-gui = "t.gui:main"',
			"[tool.poetry.scripts]",
			'poet = "t.poet:main"',
		].join("\n");
		expect(pyprojectCommands(text)).toEqual(["tool", "tool-gui", "poet"]);
	});

	it.each([
		['[project]\nname = "t"\n', []],
		["", []],
		["this is = = not toml", []],
		["[project.scripts]\n", []],
	])("%j declares nothing", (text, expected) => {
		expect(pyprojectCommands(text)).toEqual(expected);
	});
});

describe("setupCfgCommands", () => {
	it("reads the indented lines under console_scripts", () => {
		const text = [
			"[options.entry_points]",
			"console_scripts =",
			"    tool = t.cli:main",
			"    other=t.other:run",
			"",
			"[flake8]",
			"max-line-length = 100",
		].join("\n");
		expect(setupCfgCommands(text)).toEqual(["tool", "other"]);
	});

	it("reads a command on the same line, and finds none when there is no console_scripts", () => {
		expect(setupCfgCommands("console_scripts = tool = t.cli:main\n")).toEqual([
			"tool",
		]);
		expect(setupCfgCommands("[metadata]\nname = t\n")).toEqual([]);
	});
});

describe("setupPyCommands", () => {
	it.each([
		[
			`setup(name="t", entry_points={"console_scripts": ["tool=t.cli:main", 'other = t.o:run']})`,
			["tool", "other"],
		],
		[
			`entry_points = {\n  'console_scripts': [\n    'tool = t.cli:main',\n  ],\n}`,
			["tool"],
		],
		[`setup(name="t")`, []],
		[`entry_points={"gui_scripts": ["x=y:z"]}`, []],
	])("%j", (text, expected) => {
		expect(setupPyCommands(text)).toEqual(expected);
	});
});

describe("cargoCommands", () => {
	const manifest = '[package]\nname = "tool"\nversion = "0.1.0"\n';

	it("takes the package's own name when src/main.rs is there", () => {
		expect(cargoCommands(manifest, "Cargo.toml", ["src/main.rs"])).toEqual([
			"tool",
		]);
	});

	it("reads [[bin]] tables and the files of src/bin, without repeating a name", () => {
		const text = `${manifest}[[bin]]\nname = "alpha"\npath = "src/a.rs"\n[[bin]]\nname = "tool"\n`;
		expect(
			cargoCommands(text, "Cargo.toml", [
				"src/main.rs",
				"src/bin/beta.rs",
				"src/bin/nested/ignored.rs",
			]),
		).toEqual(["alpha", "tool", "beta"]);
	});

	it("looks in the manifest's own folder", () => {
		expect(
			cargoCommands(manifest, "crates/tool/Cargo.toml", [
				"src/main.rs",
				"crates/tool/src/main.rs",
			]),
		).toEqual(["tool"]);
		expect(
			cargoCommands(manifest, "crates/tool/Cargo.toml", ["src/main.rs"]),
		).toEqual([]);
	});

	it("is a library when there is no main.rs and no [[bin]]", () => {
		expect(cargoCommands(manifest, "Cargo.toml", ["src/lib.rs"])).toEqual([]);
	});
});

describe("goCommands", () => {
	const module = "module github.com/o/tool\n\ngo 1.22\n";

	it("takes a main.go next to go.mod, named for the module", () => {
		expect(goCommands(module, "go.mod", ["main.go"])).toEqual(["tool"]);
	});

	it("takes each cmd/<name>/main.go", () => {
		expect(
			goCommands(module, "go.mod", ["cmd/a/main.go", "cmd/b/main.go", "x.go"]),
		).toEqual(["a", "b"]);
	});

	it("finds nothing in a library", () => {
		expect(goCommands(module, "go.mod", ["tool.go", "util.go"])).toEqual([]);
	});
});

describe("declaredCommands", () => {
	const ok = (text: string) => ({ ok: true as const, text, truncated: false });

	it("lists each manifest that declares commands, and skips the rest and unreadable files", () => {
		const files: FileTexts = {
			"package.json": ok('{"name":"t","bin":{"t":"a.js"}}'),
			"pyproject.toml": ok('[project]\nname = "t"\n'),
			"Cargo.toml": ok('[package]\nname = "t"\n'),
			"go.mod": { ok: false, why: { reason: "not-found" } },
			"requirements.txt": ok("requests\n"),
		};
		expect(declaredCommands(files, tree("src/main.rs"))).toEqual([
			{ source: "package.json", commands: ["t"] },
			{ source: "Cargo.toml", commands: ["t"] },
		]);
	});

	it("works without a tree", () => {
		const files: FileTexts = { "Cargo.toml": ok('[package]\nname = "t"\n') };
		expect(declaredCommands(files, undefined)).toEqual([]);
	});
});

describe("hasPackageManifest", () => {
	const file = (text: string) => ({
		ok: true as const,
		text,
		truncated: false,
	});

	it("is true for the manifests of a package, wherever they sit", () => {
		for (const path of [
			"package.json",
			"client/pyproject.toml",
			"setup.py",
			"setup.cfg",
			"Cargo.toml",
			"go.mod",
		]) {
			expect(hasPackageManifest({ [path]: file("x") }), path).toBe(true);
		}
	});

	it("is false for build files, which make a program but not a package", () => {
		expect(
			hasPackageManifest({
				"CMakeLists.txt": file("add_executable(t main.cpp)"),
				Makefile: file("all:"),
			}),
		).toBe(false);
	});

	it("is false for a private package.json and true once a public one or another manifest joins it", () => {
		const root = file('{"name":"root","private":true}');
		expect(hasPackageManifest({ "package.json": root })).toBe(false);
		expect(
			hasPackageManifest({ "package.json": root, "Cargo.toml": file("x") }),
		).toBe(true);
		expect(
			hasPackageManifest({
				"package.json": root,
				"app/package.json": file('{"name":"app"}'),
			}),
		).toBe(true);
	});

	it("counts a package.json that could not be read, whose text is not known", () => {
		expect(
			hasPackageManifest({
				"package.json": { ok: false, why: { reason: "too-large" } },
			}),
		).toBe(true);
	});

	it("is false for no files", () => {
		expect(hasPackageManifest({})).toBe(false);
	});
});
