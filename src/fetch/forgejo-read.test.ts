// Synthetic: hand-made JSON in the shapes Forgejo's REST API answers (checked on codeberg.org, 2026-12-13).
import { describe, expect, it } from "vitest";
import {
	readCommitList,
	readLanguages,
	readReleases,
	readRepo,
	readSince,
	readTreePage,
} from "./forgejo-read.ts";

describe("readRepo", () => {
	const repo = {
		full_name: "someone/tuner",
		private: false,
		archived: false,
		fork: false,
		template: false,
		default_branch: "main",
		size: 120,
		description: "A tuner.",
		website: "https://tuner.example",
		topics: ["music", "cli", 4],
		language: "Go",
		created_at: "2026-01-02T03:04:05+01:00",
		updated_at: "2026-02-03T00:00:00+01:00",
		stars_count: 3,
		html_url: "https://codeberg.org/someone/tuner",
	};

	it("reads a repository: the fields a rule needs, and no license (Forgejo gives none)", () => {
		expect(readRepo(repo)).toEqual({
			fullName: "someone/tuner",
			owner: "someone",
			name: "tuner",
			private: false,
			archived: false,
			disabled: false,
			isTemplate: false,
			defaultBranch: "main",
			sizeKb: 120,
			topics: ["music", "cli"],
			hasPages: false,
			createdAt: "2026-01-02T03:04:05+01:00",
			pushedAt: "2026-02-03T00:00:00+01:00",
			stars: 3,
			htmlUrl: "https://codeberg.org/someone/tuner",
			description: "A tuner.",
			homepage: "https://tuner.example",
			language: "Go",
		});
		expect(readRepo(repo)).not.toHaveProperty("license");
	});

	it("keeps a fork's parent, and a template", () => {
		expect(
			readRepo({
				...repo,
				fork: true,
				parent: { full_name: "upstream/tuner" },
			}),
		).toMatchObject({ forkOf: "upstream/tuner" });
		expect(readRepo({ ...repo, template: true })).toMatchObject({
			isTemplate: true,
		});
	});

	it("reads nothing from what is not a repository", () => {
		expect(readRepo({ message: "not found" })).toBeUndefined();
		expect(readRepo({ full_name: "alone" })).toBeUndefined();
		expect(readRepo([])).toBeUndefined();
	});
});

describe("readTreePage", () => {
	it("keeps blobs, folders and submodules with their sizes, and says when more pages follow", () => {
		expect(
			readTreePage({
				truncated: true,
				tree: [
					{ path: "README.md", type: "blob", size: 120 },
					{ path: "src", type: "tree" },
					{ path: "lib/x", type: "commit" },
					{ path: "odd", type: "other" },
					{ type: "blob" },
				],
			}),
		).toEqual({
			entries: [
				{ path: "README.md", type: "blob", size: 120 },
				{ path: "src", type: "tree" },
				{ path: "lib/x", type: "commit" },
			],
			more: true,
		});
		expect(readTreePage({ tree: [], truncated: false })).toEqual({
			entries: [],
			more: false,
		});
		expect(readTreePage({ message: "x" })).toBeUndefined();
	});
});

describe("readCommitList", () => {
	it("reads the hash, the two dates and the first line of the message", () => {
		expect(
			readCommitList([
				{
					sha: "abc",
					created: "2026-03-01T10:00:00+01:00",
					commit: {
						author: { name: "A", date: "2026-03-01T10:00:00+01:00" },
						committer: { date: "2026-03-02T10:00:00+01:00" },
						message: "Add levels\n\nMore",
					},
				},
				{ sha: "def", commit: {} },
				{ commit: { message: "no hash" } },
			]),
		).toEqual([
			{
				sha: "abc",
				authoredAt: "2026-03-01T10:00:00+01:00",
				committedAt: "2026-03-02T10:00:00+01:00",
				subject: "Add levels",
			},
			{ sha: "def", authoredAt: "", committedAt: "", subject: "" },
		]);
		expect(readCommitList("x")).toEqual([]);
	});
});

describe("readSince", () => {
	const commit = (sha: string, date: string, message: string) => ({
		sha,
		commit: { author: { date }, committer: { date }, message },
	});

	it("reads the commits oldest first and the files by name, with no line counts", () => {
		expect(
			readSince({
				total_commits: 2,
				commits: [
					commit("c2", "2026-03-05T10:00:00Z", "Second"),
					commit("c1", "2026-03-02T10:00:00Z", "First"),
				],
				files: [{ filename: "a.py", status: "added" }, { status: "x" }],
			}),
		).toEqual({
			commits: 2,
			firstAt: "2026-03-02T10:00:00Z",
			lastAt: "2026-03-05T10:00:00Z",
			subjects: ["First", "Second"],
			files: [{ path: "a.py", additions: 0, deletions: 0 }],
			filesTruncated: false,
			linesKnown: false,
		});
	});

	it("lists a file once although the comparison lists it once for each commit that changed it", () => {
		const since = readSince({
			total_commits: 3,
			commits: [],
			files: [
				{ filename: "src/main.zig", status: "modified" },
				{ filename: "README.md", status: "added" },
				{ filename: "src/main.zig", status: "modified" },
				{ filename: "src/main.zig", status: "modified" },
			],
		});
		expect(since?.files.map((file) => file.path)).toEqual([
			"src/main.zig",
			"README.md",
		]);
		expect(since?.filesTruncated).toBe(false);
	});

	it("keeps the real count and leaves the last date out when the list is shorter than the count", () => {
		const since = readSince({
			total_commits: 40,
			commits: [commit("c1", "2026-03-02T10:00:00Z", "First")],
			files: [],
		});
		expect(since?.commits).toBe(40);
		expect(since?.lastAt).toBeUndefined();
	});

	it("is nothing for an answer that is not a comparison", () => {
		expect(readSince({ message: "x" })).toBeUndefined();
	});
});

describe("readReleases and readLanguages", () => {
	it("reads a release's files with their sizes and download counts", () => {
		expect(
			readReleases([
				{
					tag_name: "v1",
					name: "One",
					draft: false,
					prerelease: true,
					published_at: "2026-03-01T00:00:00Z",
					assets: [
						{ name: "tuner-linux-amd64", size: 1234, download_count: 7 },
						{ size: 3 },
					],
				},
				{ name: "no tag" },
			]),
		).toEqual([
			{
				tag: "v1",
				name: "One",
				draft: false,
				prerelease: true,
				publishedAt: "2026-03-01T00:00:00Z",
				assets: [
					{
						name: "tuner-linux-amd64",
						size: 1234,
						contentType: "",
						downloads: 7,
					},
				],
			},
		]);
	});

	it("reads the bytes of each language", () => {
		expect(readLanguages({ Go: 18985587, Odd: "x" })).toEqual({ Go: 18985587 });
		expect(readLanguages([])).toBeUndefined();
	});
});
