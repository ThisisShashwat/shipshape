// Synthetic: trees made by hand.
import { describe, expect, it } from "vitest";
import { docsFilesRead } from "../catalogue/thresholds.ts";
import type { TreeFacts } from "../model/github.ts";
import { docsFilesToRead } from "./docs-files.ts";

const treeOf = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({
		path,
		type: path.endsWith("/") ? "tree" : "blob",
	})),
	truncated: false,
	empty: false,
});

describe("docsFilesToRead", () => {
	it("reads nothing when there is no docs folder", () => {
		expect(
			docsFilesToRead(treeOf("README.md", "src/index.ts", "guide/install.md")),
		).toEqual([]);
	});

	it.each(["docs", "doc", "documentation", "Docs"])(
		"reads Markdown files of a folder named %s at the top",
		(folder) => {
			expect(docsFilesToRead(treeOf(`${folder}/intro.md`))).toEqual([
				`${folder}/intro.md`,
			]);
		},
	);

	it("leaves out a docs folder inside another folder, files that are not Markdown, and the folder entries", () => {
		expect(
			docsFilesToRead(
				treeOf(
					"packages/a/docs/api.md",
					"docs/",
					"docs/logo.png",
					"docs/conf.py",
					"docs/api.md",
					"docs/notes.txt",
				),
			),
		).toEqual(["docs/api.md"]);
	});

	it("accepts .md, .mdx and .markdown, whatever the case of the extension", () => {
		expect(
			docsFilesToRead(treeOf("docs/a.md", "docs/b.mdx", "docs/c.MARKDOWN")),
		).toEqual(["docs/a.md", "docs/b.mdx", "docs/c.MARKDOWN"]);
	});

	it(`reads at most ${docsFilesRead}, the install, usage and API pages first`, () => {
		const paths = docsFilesToRead(
			treeOf(
				"docs/changelog.md",
				"docs/zebra.md",
				"docs/index.md",
				"docs/api.md",
				"docs/usage.md",
				"docs/installation.md",
				"docs/contributing.md",
			),
		);
		expect(paths).toEqual([
			"docs/installation.md",
			"docs/usage.md",
			"docs/api.md",
		]);
		expect(paths).toHaveLength(docsFilesRead);
	});

	it("prefers the shallower of two files that rank alike, then the name", () => {
		expect(
			docsFilesToRead(
				treeOf(
					"docs/en/guide/api.md",
					"docs/en/api.md",
					"docs/api.md",
					"docs/b.md",
					"docs/a.md",
				),
			),
		).toEqual(["docs/api.md", "docs/en/api.md", "docs/en/guide/api.md"]);
	});

	it("treats getting_started and getting-started the same", () => {
		expect(
			docsFilesToRead(
				treeOf("docs/zzz.md", "docs/getting_started.md", "docs/aaa.md"),
			)[0],
		).toBe("docs/getting_started.md");
	});

	it("leaves out files under folders of other people's code", () => {
		expect(
			docsFilesToRead(
				treeOf(
					"docs/node_modules/x/readme.md",
					"docs/vendor/y.md",
					"docs/z.md",
				),
			),
		).toEqual(["docs/z.md"]);
	});

	it("does not read a file named like a folder entry that is a git submodule", () => {
		const tree: TreeFacts = {
			entries: [{ path: "docs/theme.md", type: "commit" }],
			truncated: false,
			empty: false,
		};
		expect(docsFilesToRead(tree)).toEqual([]);
	});
});
