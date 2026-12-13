// Synthetic: hand-made unified diffs in the form `git diff` gives.
import { describe, expect, it } from "vitest";
import { parseUnifiedDiff } from "./unified-diff.ts";

const modified = [
	"diff --git a/src/a.py b/src/a.py",
	"index 1111111..2222222 100644",
	"--- a/src/a.py",
	"+++ b/src/a.py",
	"@@ -1,3 +1,4 @@",
	" keep",
	"-old one",
	"-old two",
	"+new one",
	"+new two",
	"+new three",
	" keep",
].join("\n");

describe("parseUnifiedDiff", () => {
	it("counts the lines each file added and removed, and not the ones it kept", () => {
		expect(parseUnifiedDiff(modified)).toEqual([
			{ path: "src/a.py", additions: 3, deletions: 2 },
		]);
	});

	it("reads several files, and several hunks of one", () => {
		const text = [
			modified,
			"@@ -20,2 +21,3 @@",
			" keep",
			"+one more",
			"diff --git a/README.md b/README.md",
			"--- a/README.md",
			"+++ b/README.md",
			"@@ -1 +1 @@",
			"-a",
			"+b",
		].join("\n");
		expect(parseUnifiedDiff(text)).toEqual([
			{ path: "src/a.py", additions: 4, deletions: 2 },
			{ path: "README.md", additions: 1, deletions: 1 },
		]);
	});

	it("names a new file by its new path and a deleted one by its old path", () => {
		const text = [
			"diff --git a/new.txt b/new.txt",
			"new file mode 100644",
			"--- /dev/null",
			"+++ b/new.txt",
			"@@ -0,0 +1,2 @@",
			"+x",
			"+y",
			"diff --git a/gone.txt b/gone.txt",
			"deleted file mode 100644",
			"--- a/gone.txt",
			"+++ /dev/null",
			"@@ -1,3 +0,0 @@",
			"-a",
			"-b",
			"-c",
		].join("\n");
		expect(parseUnifiedDiff(text)).toEqual([
			{ path: "new.txt", additions: 2, deletions: 0 },
			{ path: "gone.txt", additions: 0, deletions: 3 },
		]);
	});

	it("names a renamed file by its new path", () => {
		const text = [
			"diff --git a/old/name.py b/new/name.py",
			"similarity index 90%",
			"rename from old/name.py",
			"rename to new/name.py",
			"--- a/old/name.py",
			"+++ b/new/name.py",
			"@@ -1 +1 @@",
			"-a",
			"+b",
		].join("\n");
		expect(parseUnifiedDiff(text)).toEqual([
			{ path: "new/name.py", additions: 1, deletions: 1 },
		]);
	});

	it("gives a binary file, which has no hunk, no lines", () => {
		const text = [
			"diff --git a/art/hero.glb b/art/hero.glb",
			"new file mode 100644",
			"index 0000000..3333333",
			"Binary files /dev/null and b/art/hero.glb differ",
		].join("\n");
		expect(parseUnifiedDiff(text)).toEqual([
			{ path: "art/hero.glb", additions: 0, deletions: 0 },
		]);
	});

	it("counts a line of content that looks like a header, inside a hunk", () => {
		const text = [
			"diff --git a/x.md b/x.md",
			"--- a/x.md",
			"+++ b/x.md",
			"@@ -1,2 +1,2 @@",
			"--- a rule",
			"+++ a rule",
		].join("\n");
		expect(parseUnifiedDiff(text)).toEqual([
			{ path: "x.md", additions: 1, deletions: 1 },
		]);
	});

	it("is no files for text with none", () => {
		expect(parseUnifiedDiff("")).toEqual([]);
		expect(parseUnifiedDiff("not a diff\n+ line")).toEqual([]);
	});
});
