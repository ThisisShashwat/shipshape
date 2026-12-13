// Synthetic: the host is a stand-in that records which files are asked for and answers each with
// an empty text, so these tests show which entry files `readEntryFiles` chooses, nothing else.
import { describe, expect, it } from "vitest";
import { FixtureTransport } from "../fetch/fixture.ts";
import type { Fact } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { readEntryFiles } from "./gather-entry.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";
import { available } from "./unavailable.ts";

const now = () => new Date("2026-12-12T12:00:00Z");
const here = { label: "test", url: "https://github.com/o/r" };

const repo: Fact<RepoFacts> = available(
	{
		fullName: "o/r",
		owner: "o",
		name: "r",
		private: false,
		archived: false,
		disabled: false,
		isTemplate: false,
		defaultBranch: "main",
		sizeKb: 1,
		topics: [],
		hasPages: false,
		createdAt: "2026-01-01T00:00:00Z",
		pushedAt: "2026-02-01T00:00:00Z",
		stars: 0,
		htmlUrl: "https://github.com/o/r",
	},
	here,
	now,
);

const treeOf = (...paths: string[]): Fact<TreeFacts> =>
	available(
		{
			entries: paths.map((path) => ({ path, type: "blob" as const })),
			truncated: false,
			empty: false,
		},
		here,
		now,
	);

const manifest = (text: string): Fact<FileTexts> =>
	available(
		{ "pyproject.toml": { ok: true, text, truncated: false } },
		here,
		now,
	);

/** The files the engine asked the host for, in each request. */
async function entryFilesAsked(
	tree: Fact<TreeFacts>,
	files: Fact<FileTexts>,
): Promise<string[][]> {
	const asked: string[][] = [];
	const host = {
		rateLimit: () => undefined,
		async getFileTexts(
			_owner: string,
			_name: string,
			_ref: string,
			paths: string[],
		): Promise<Fact<FileTexts>> {
			asked.push(paths);
			return available(
				Object.fromEntries(
					paths.map((path) => [
						path,
						{ ok: true as const, text: "", truncated: false },
					]),
				),
				here,
				now,
			);
		},
	};
	const reader = {
		host,
		github: host,
		transport: FixtureTransport.fromRecordings([]),
		run: limiter(2),
		now,
		stopped: {},
	} as unknown as Reader;
	await readEntryFiles(reader, { repo, tree, files });
	return asked;
}

describe("readEntryFiles and a pyproject.toml", () => {
	const tree = treeOf(
		"pyproject.toml",
		"other/__init__.py",
		"my_tool/__init__.py",
	);

	it("reads the package the project names, by its folder", async () => {
		expect(
			await entryFilesAsked(tree, manifest('[project]\nname = "my-tool"\n')),
		).toEqual([["my_tool/__init__.py"]]);
	});

	it("reads Poetry's package name too", async () => {
		expect(
			await entryFilesAsked(
				tree,
				manifest('[tool.poetry]\nname = "My-Tool"\n'),
			),
		).toEqual([["my_tool/__init__.py"]]);
	});

	it("falls back to the shallowest __init__.py when the file is not TOML", async () => {
		expect(await entryFilesAsked(tree, manifest("name = = broken"))).toEqual([
			["other/__init__.py"],
		]);
	});

	it("falls back to it for a project with no pyproject.toml at all", async () => {
		expect(await entryFilesAsked(tree, available({}, here, now))).toEqual([
			["other/__init__.py"],
		]);
	});
});
