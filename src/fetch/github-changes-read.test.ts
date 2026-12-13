// Hand-made (synthetic) answers: the shapes of GitHub's commit detail and comparison.
import { describe, expect, it } from "vitest";
import { readCommitChange, readFirstSha, readSince } from "./github-read.ts";
import { commitBeforeUrl, compareUrl } from "./github-urls.ts";

const commit = (sha: string, date: string, message: string) => ({
	sha,
	commit: { author: { date }, committer: { date }, message },
});

describe("readCommitChange", () => {
	it("reads the files with their line counts, and the message's first line", () => {
		expect(
			readCommitChange({
				...commit("abc", "2026-03-01T10:00:00Z", "Add levels\n\nMore text"),
				files: [
					{
						filename: "src/level.py",
						additions: 40,
						deletions: 2,
						status: "added",
					},
					{ filename: "README.md", additions: 1, deletions: 1 },
				],
			}),
		).toEqual({
			sha: "abc",
			authoredAt: "2026-03-01T10:00:00Z",
			subject: "Add levels",
			files: [
				{ path: "src/level.py", additions: 40, deletions: 2 },
				{ path: "README.md", additions: 1, deletions: 1 },
			],
		});
	});

	it("takes a file with no line counts (a binary one) as 0 and 0", () => {
		const change = readCommitChange({
			...commit("abc", "2026-03-01T10:00:00Z", "Art"),
			files: [{ filename: "hero.glb" }],
		});
		expect(change?.files).toEqual([
			{ path: "hero.glb", additions: 0, deletions: 0 },
		]);
	});

	it("is an empty list for a commit with no files, and nothing for an answer with no list", () => {
		expect(
			readCommitChange({
				...commit("a", "2026-03-01T10:00:00Z", "m"),
				files: [],
			})?.files,
		).toEqual([]);
		expect(
			readCommitChange(commit("a", "2026-03-01T10:00:00Z", "m")),
		).toBeUndefined();
		expect(readCommitChange({ files: [] })).toBeUndefined();
		expect(readCommitChange("x")).toBeUndefined();
	});

	it("skips a file entry that has no name", () => {
		const change = readCommitChange({
			...commit("a", "2026-03-01T10:00:00Z", "m"),
			files: [{ additions: 3 }, 7, { filename: "a.py", additions: 1 }],
		});
		expect(change?.files).toEqual([
			{ path: "a.py", additions: 1, deletions: 0 },
		]);
	});
});

describe("readFirstSha", () => {
	it("is the first commit of a list, and nothing for an empty one", () => {
		expect(readFirstSha([commit("one", "2026-01-01T00:00:00Z", "a")])).toBe(
			"one",
		);
		expect(readFirstSha([])).toBeUndefined();
		expect(readFirstSha({})).toBeUndefined();
	});
});

describe("readSince", () => {
	const listed = [
		commit("c1", "2026-03-02T10:00:00Z", "First step"),
		commit("c2", "2026-03-05T10:00:00Z", "Second step\n\nbody"),
	];

	it("reads the commits (oldest first), the dates and the files", () => {
		expect(
			readSince({
				total_commits: 2,
				commits: listed,
				files: [{ filename: "a.py", additions: 5, deletions: 1 }],
			}),
		).toEqual({
			commits: 2,
			firstAt: "2026-03-02T10:00:00Z",
			lastAt: "2026-03-05T10:00:00Z",
			subjects: ["First step", "Second step"],
			files: [{ path: "a.py", additions: 5, deletions: 1 }],
			filesTruncated: false,
		});
	});

	it("keeps the real count and leaves the last date out when the list is cut", () => {
		const since = readSince({ total_commits: 140, commits: listed, files: [] });
		expect(since?.commits).toBe(140);
		expect(since?.firstAt).toBe("2026-03-02T10:00:00Z");
		expect(since?.lastAt).toBeUndefined();
	});

	it("is no commits and no files for a comparison of a commit with itself", () => {
		expect(readSince({ total_commits: 0, commits: [], files: [] })).toEqual({
			commits: 0,
			subjects: [],
			files: [],
			filesTruncated: false,
		});
	});

	it("keeps at most ten subjects", () => {
		const many = Array.from({ length: 14 }, (_, i) =>
			commit(`c${i}`, "2026-03-02T10:00:00Z", `step ${i}`),
		);
		expect(
			readSince({ total_commits: 14, commits: many, files: [] })?.subjects,
		).toHaveLength(10);
	});

	it("reads nothing from an answer that is not a comparison", () => {
		expect(readSince({ message: "Not Found" })).toBeUndefined();
		expect(readSince([])).toBeUndefined();
	});
});

describe("the addresses", () => {
	it("asks for the newest commit on or before a time", () => {
		expect(commitBeforeUrl("o", "r", "2026-03-01T23:59:59Z")).toBe(
			"https://api.github.com/repos/o/r/commits?until=2026-03-01T23%3A59%3A59Z&per_page=1",
		);
	});

	it("compares a commit with a branch, 100 files to a page", () => {
		expect(compareUrl("o", "r", "abc123", "main")).toBe(
			"https://api.github.com/repos/o/r/compare/abc123...main?per_page=100",
		);
	});
});
