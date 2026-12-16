import { describe, expect, it } from "vitest";
import { folderHoldsAll, folderNames } from "./folders.ts";

describe("folderNames", () => {
	it("lists the file names of each folder, the top included", () => {
		const folders = folderNames(["a.md", "src/b.ts", "src/c.ts", "src/x/d.ts"]);
		expect(folders).toEqual([["a.md"], ["b.ts", "c.ts"], ["d.ts"]]);
	});

	it("gives nothing for no paths", () => {
		expect(folderNames([])).toEqual([]);
	});

	it("keeps a folder's files together however far apart they are listed", () => {
		expect(folderNames(["a/x", "b/y", "a/z"])).toEqual([["x", "z"], ["y"]]);
	});
});

describe("folderHoldsAll", () => {
	const patterns = [/^config\.ya?ml$/, /^dockerfile$/];

	it("holds when one folder has a file for each pattern", () => {
		expect(
			folderHoldsAll(
				folderNames(["app/config.yaml", "app/dockerfile"]),
				patterns,
			),
		).toBe(true);
		expect(
			folderHoldsAll(
				folderNames(["config.yml", "dockerfile", "readme.md"]),
				patterns,
			),
		).toBe(true);
	});

	it("does not hold when the files are in different folders", () => {
		expect(
			folderHoldsAll(folderNames(["a/config.yaml", "b/dockerfile"]), patterns),
		).toBe(false);
		expect(
			folderHoldsAll(folderNames(["config.yaml", "app/dockerfile"]), patterns),
		).toBe(false);
	});

	it("does not hold when one pattern has no file, or there are no folders", () => {
		expect(folderHoldsAll(folderNames(["app/config.yaml"]), patterns)).toBe(
			false,
		);
		expect(folderHoldsAll([], patterns)).toBe(false);
	});

	it("matches the name of a file only, never a folder's name", () => {
		expect(
			folderHoldsAll(folderNames(["dockerfile/x", "config.yaml/y"]), patterns),
		).toBe(false);
	});
});
