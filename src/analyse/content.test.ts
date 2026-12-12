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
