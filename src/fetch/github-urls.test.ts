import { describe, expect, it } from "vitest";
import {
	commitsUrl,
	commitUrl,
	languagesUrl,
	pullFilesUrl,
	pullUrl,
	rawUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "./github-urls.ts";

describe("GitHub API addresses", () => {
	it.each([
		[
			repoUrl("octocat", "Hello-World"),
			"https://api.github.com/repos/octocat/Hello-World",
		],
		[
			readmeUrl("octocat", "Hello-World"),
			"https://api.github.com/repos/octocat/Hello-World/readme",
		],
		[
			languagesUrl("octocat", "Hello-World"),
			"https://api.github.com/repos/octocat/Hello-World/languages",
		],
		[
			releasesUrl("octocat", "Hello-World"),
			"https://api.github.com/repos/octocat/Hello-World/releases?per_page=100",
		],
		[
			commitUrl("octocat", "Hello-World", "abc123"),
			"https://api.github.com/repos/octocat/Hello-World/commits/abc123",
		],
		[
			pullUrl("octocat", "Hello-World", 7),
			"https://api.github.com/repos/octocat/Hello-World/pulls/7",
		],
		[
			pullFilesUrl("octocat", "Hello-World", 7),
			"https://api.github.com/repos/octocat/Hello-World/pulls/7/files?per_page=100",
		],
	])("%s", (built, expected) => {
		expect(built).toBe(expected);
	});

	it("builds raw file addresses with every path segment escaped", () => {
		expect(rawUrl("a", "b", "main", "package.json")).toBe(
			"https://raw.githubusercontent.com/a/b/main/package.json",
		);
		expect(rawUrl("a", "b", "feature/x", "docs/My File #1.md")).toBe(
			"https://raw.githubusercontent.com/a/b/feature/x/docs/My%20File%20%231.md",
		);
	});

	it("asks for the whole tree of a ref, with the ref escaped", () => {
		expect(treeUrl("a", "b", "main")).toBe(
			"https://api.github.com/repos/a/b/git/trees/main?recursive=1",
		);
		expect(treeUrl("a", "b", "feature/x")).toBe(
			"https://api.github.com/repos/a/b/git/trees/feature%2Fx?recursive=1",
		);
	});

	it("asks for the first page of commits without a page number, and later pages with one", () => {
		expect(commitsUrl("a", "b")).toBe(
			"https://api.github.com/repos/a/b/commits?per_page=100",
		);
		expect(commitsUrl("a", "b", 1)).toBe(commitsUrl("a", "b"));
		expect(commitsUrl("a", "b", 4)).toBe(
			"https://api.github.com/repos/a/b/commits?per_page=100&page=4",
		);
	});
});
