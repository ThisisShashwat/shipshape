import { describe, expect, it } from "vitest";
import { globMatches, matchingPaths } from "./glob.ts";

describe("globMatches", () => {
	it.each([
		["bom.csv", "bom.csv", true],
		["bom.csv", "pcb/bom.csv", true],
		["bom.csv", "pcb/BOM.CSV", true],
		["bom.csv", "pcb/bom.csv.bak", false],
		["bom.csv", "mybom.csv", false],
		["*.html", "index.html", true],
		["*.html", "pages/about.html", true],
		["*.html", "index.htm", false],
		["vite.config.*", "vite.config.ts", true],
		["vite.config.*", "web/vite.config.mjs", true],
		["vite.config.*", "vite.configs", false],
		[".gitignore", ".gitignore", true],
		[".gitignore", "a/.gitignore", true],
		["pcb/*.csv", "pcb/bom.csv", true],
		["pcb/*.csv", "pcb/rev2/bom.csv", false],
		["pcb/*.csv", "hw/pcb/bom.csv", false],
		["**/*.csv", "bom.csv", true],
		["**/*.csv", "a/b/c.csv", true],
		["pcb/**", "pcb/a/b.kicad_pcb", true],
		["pcb/**", "other/pcb/a", false],
		["file?.txt", "file1.txt", true],
		["file?.txt", "file12.txt", false],
		["a+b.txt", "a+b.txt", true],
		["a+b.txt", "aab.txt", false],
		["/license.*", "LICENSE.md", true],
		["/license.*", "src/license.ts", false],
		["/license", "docs/LICENSE", false],
		["/license", "LICENSE", true],
		["/license", "license-checker.js", false],
		["/*.md", "readme.md", true],
		["/*.md", "docs/readme.md", false],
		["/pcb/*.csv", "pcb/bom.csv", true],
		["/pcb/*.csv", "hw/pcb/bom.csv", false],
	])("%s on %s is %s", (glob, path, expected) => {
		expect(globMatches(glob, path)).toBe(expected);
	});
});

describe("matchingPaths", () => {
	it("keeps the paths that match any glob, in order", () => {
		expect(
			matchingPaths(
				["*.css", "*.js"],
				["index.html", "app.js", "docs/readme.md", "style.css"],
			),
		).toEqual(["app.js", "style.css"]);
	});

	it("finds nothing for no globs", () => {
		expect(matchingPaths([], ["a"])).toEqual([]);
	});
});
