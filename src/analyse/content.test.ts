import { describe, expect, it } from "vitest";
import type { TreeFacts } from "../model/github.ts";
import { repositoryContent } from "./content.ts";

// Hand-made trees (synthetic).
const tree = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({
		path,
		type: path.endsWith("/") ? "tree" : "blob",
	})),
	truncated: false,
	empty: false,
});

describe("repositoryContent", () => {
	it("an empty tree has no files and nothing recognised", () => {
		expect(
			repositoryContent({ entries: [], truncated: false, empty: true }),
		).toEqual({
			files: [],
			recognised: false,
		});
	});

	it.each([
		[["README.md"]],
		[["README.md", "LICENSE"]],
		[["readme.rst", "LICENSE.txt", ".gitignore", ".gitattributes"]],
		[["README.md", ".github/workflows/ci.yml", ".github/FUNDING.yml"]],
		[["COPYING", "NOTICE", "UNLICENSE", "LICENCE.md"]],
		[["README.md", "LICENSE-MIT", "LICENSE-APACHE", "LICENSES/MIT.txt"]],
	])("%j holds nothing but the files every repository has", (paths) => {
		expect(repositoryContent(tree(...paths))).toEqual({
			files: [],
			recognised: false,
		});
	});

	it("a README in a folder is not boilerplate, a top-level one is", () => {
		expect(
			repositoryContent(tree("README.md", "docs/README.md")).files,
		).toEqual(["docs/README.md"]);
	});

	it.each([
		[["README.md", "main.py"], "source code"],
		[["README.md", "index.html"], "a web page"],
		[["README.md", "package.json"], "a manifest"],
		[["README.md", "board/keyboard.kicad_pcb"], "a PCB file"],
		[["README.md", "case/shell.stl"], "a mesh"],
		[["README.md", "firmware/main.ino"], "firmware source"],
		[["Dockerfile"], "a Dockerfile"],
	])("%j holds a recognised file (%s)", (paths) => {
		const content = repositoryContent(tree(...paths));
		expect(content.recognised).toBe(true);
		expect(content.files.length).toBeGreaterThan(0);
	});

	// Measured on 59 saved repositories with a `pack.mcmeta`: 37 were "none look like source code, a build
	// file or a design file" (a data pack is `.mcfunction` and JSON files), and none is now.
	it.each([
		[
			["pack.mcmeta", "data/pack/function/tick.mcfunction"],
			"a data pack with functions",
		],
		[
			["pack.mcmeta", "data/pack/recipe/coal_ore.json"],
			"a data pack of recipes only",
		],
		[["pack.mcmeta", "assets/pack/textures/item/a.png"], "a resource pack"],
		[
			["Item Giver 1.20/pack.mcmeta", "Item Giver 1.21/pack.mcmeta"],
			"a pack for each version",
		],
		[["data/pack/function/tick.mcfunction"], "functions without a pack.mcmeta"],
	])("%j holds a recognised file (%s)", (paths) => {
		expect(repositoryContent(tree(...paths)).recognised).toBe(true);
	});

	// Measured on 13 saved repositories with `.rpy` files (a Ren'Py visual novel is `.rpy` scripts, pictures
	// and sounds): 7 were "none look like source code, a build file or a design file", and none is now.
	it.each([
		[
			["game/script.rpy", "game/gui.rpy", "game/images/bg room.png"],
			"a visual novel",
		],
		[
			["game/options.rpy", "game/gui/button/idle.png"],
			"one script and pictures",
		],
		[["Game/Script.RPY"], "a script written in capitals"],
	])("%j holds a recognised file (%s)", (paths) => {
		expect(repositoryContent(tree(...paths)).recognised).toBe(true);
	});

	// Measured on 1,604 saved repositories: 6 held only scripts or C++ files by these extensions and none is now.
	it.each([
		[["Install.ps1", "Modules/Tools.psm1"], "PowerShell scripts"],
		[["build.bat", "tools/run.cmd"], "batch files"],
		[["setup.bash"], "a bash script"],
		[["completions/_tool.zsh"], "a zsh script"],
		[["Modules/Tools.psm1"], "a PowerShell module"],
		[["tools/run.cmd"], "a command script"],
		[["include/tuna.hh"], "a C++ header"],
		[["include/util.hxx"], "a C++ header with another extension"],
		[["src/main.cxx"], "a C++ source file"],
		[["SCRIPTS/INSTALL.PS1"], "a script written in capitals"],
	])("%j holds a recognised file (%s)", (paths) => {
		expect(repositoryContent(tree(...paths)).recognised).toBe(true);
	});

	it.each([
		[["gradlew.bat", "gradlew", "gradle/wrapper/gradle-wrapper.properties"]],
		[["mvnw.cmd", "mvnw"]],
	])("%j, the wrapper a build tool writes, is not source code", (paths) => {
		expect(repositoryContent(tree(...paths)).recognised).toBe(false);
	});

	it("a compiled Ren'Py script is not source code", () => {
		expect(
			repositoryContent(tree("game/script.rpyc", "game/gui.rpyc")).recognised,
		).toBe(false);
	});

	it("JSON data files with no pack.mcmeta are not a recognised project", () => {
		expect(
			repositoryContent(tree("data/pack/recipe/coal_ore.json", "notes.txt"))
				.recognised,
		).toBe(false);
	});

	it("a source file with license in its name is code, not the license", () => {
		expect(repositoryContent(tree("README.md", "license.py"))).toEqual({
			files: ["license.py"],
			recognised: true,
		});
	});

	it("files nobody recognises are listed but not recognised", () => {
		expect(
			repositoryContent(tree("README.md", "notes.txt", "photo.jpg", "LICENSE")),
		).toEqual({ files: ["notes.txt", "photo.jpg"], recognised: false });
	});

	it("a lockfile or an env example alone does not make a project", () => {
		expect(
			repositoryContent(tree("package-lock.json", ".env.example")).recognised,
		).toBe(false);
	});

	it("folders, submodules and other people's code do not count", () => {
		const content = repositoryContent({
			entries: [
				{ path: "node_modules/left-pad/index.js", type: "blob" },
				{ path: "vendor/lib.c", type: "blob" },
				{ path: "extern", type: "commit" },
				{ path: "src", type: "tree" },
			],
			truncated: false,
			empty: false,
		});
		expect(content).toEqual({ files: [], recognised: false });
	});
});
