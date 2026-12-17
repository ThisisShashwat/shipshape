// Synthetic: trees made by hand.
import { describe, expect, it } from "vitest";
import type { TreeFacts } from "../model/github.ts";
import { isStaticPage } from "./static-page.ts";

const treeOf = (...paths: string[]): TreeFacts => ({
	entries: paths.map((path) => ({ path, type: "blob" })),
	truncated: false,
	empty: false,
});

describe("isStaticPage", () => {
	it("is a page with an index.html at the top and nothing to install", () => {
		expect(
			isStaticPage(treeOf("README.md", "index.html", "style.css", "app.js")),
		).toBe(true);
	});

	it("takes the file name whatever its case", () => {
		expect(isStaticPage(treeOf("Index.HTML"))).toBe(true);
	});

	it("is not one without an index.html at the top", () => {
		expect(isStaticPage(treeOf("README.md", "docs/index.html"))).toBe(false);
		expect(isStaticPage(treeOf("README.md", "main.html"))).toBe(false);
	});

	it.each([
		"package.json",
		"requirements.txt",
		"pyproject.toml",
		"Cargo.toml",
		"go.mod",
		"composer.json",
		"Gemfile",
		"pom.xml",
		"web/package.json",
	])("is not one when the repository has a %s", (manifest) => {
		expect(isStaticPage(treeOf("index.html", manifest))).toBe(false);
	});

	it("does not count a manifest under a folder of other people's code", () => {
		expect(
			isStaticPage(treeOf("index.html", "node_modules/x/package.json")),
		).toBe(true);
	});

	it("does not take a folder or a submodule named index.html for the page", () => {
		const tree: TreeFacts = {
			entries: [{ path: "index.html", type: "tree" }],
			truncated: false,
			empty: false,
		};
		expect(isStaticPage(tree)).toBe(false);
	});
});
