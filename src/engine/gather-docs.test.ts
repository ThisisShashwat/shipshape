// Synthetic: the repository, the tree and the client are made by hand; no request leaves the test.
import { describe, expect, it } from "vitest";
import type { GithubClient } from "../fetch/github.ts";
import type { Fact, Source, Why } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { readDocsFiles } from "./gather-docs.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";

const now = () => new Date("2026-12-12T12:00:00Z");
const source: Source = {
	label: "x",
	url: "https://github.com/o/r",
	readAt: now().toISOString(),
};
const repo: Fact<RepoFacts> = {
	ok: true,
	source,
	value: {
		owner: "o",
		name: "r",
		defaultBranch: "main",
		htmlUrl: "https://github.com/o/r",
	} as RepoFacts,
};
const treeOf = (...paths: string[]): Fact<TreeFacts> => ({
	ok: true,
	source,
	value: {
		entries: paths.map((path) => ({ path, type: "blob" as const })),
		truncated: false,
		empty: false,
	},
});

function readerAsking(asked: string[][], answer: Fact<FileTexts>): Reader {
	const github = {
		rateLimit: () => undefined,
		getFileTexts: async (
			_owner: string,
			_name: string,
			_ref: string,
			paths: string[],
		) => {
			asked.push(paths);
			return answer;
		},
	} as unknown as GithubClient;
	return {
		host: github,
		run: limiter(1),
		now,
		stopped: {},
	} as unknown as Reader;
}

const text = (body: string) => ({
	ok: true as const,
	text: body,
	truncated: false,
});

describe("readDocsFiles", () => {
	it("reads the files chosen from the docs folder, and keeps what it gets", async () => {
		const asked: string[][] = [];
		const answer: FileTexts = { "docs/install.md": text("# Install") };
		const fact = await readDocsFiles(
			readerAsking(asked, { ok: true, source, value: answer }),
			{
				repo,
				tree: treeOf(
					"README.md",
					"docs/install.md",
					"docs/logo.png",
					"src/a.ts",
				),
			},
		);
		expect(asked).toEqual([["docs/install.md"]]);
		expect(fact).toMatchObject({ ok: true, value: answer });
	});

	it("asks for nothing, and says there are no files, when the repository has no docs folder", async () => {
		const asked: string[][] = [];
		const fact = await readDocsFiles(
			readerAsking(asked, { ok: true, source, value: {} }),
			{ repo, tree: treeOf("README.md", "src/a.ts") },
		);
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: {} });
	});

	it("asks for at most three files, at one request each in one call", async () => {
		const asked: string[][] = [];
		await readDocsFiles(readerAsking(asked, { ok: true, source, value: {} }), {
			repo,
			tree: treeOf(
				"docs/a.md",
				"docs/b.md",
				"docs/c.md",
				"docs/d.md",
				"docs/e.md",
			),
		});
		expect(asked).toHaveLength(1);
		expect(asked[0]).toHaveLength(3);
	});

	it("passes on the failure of the read", async () => {
		const why: Why = { reason: "rate-limited" };
		const fact = await readDocsFiles(
			readerAsking([], { ok: false, why, source }),
			{ repo, tree: treeOf("docs/a.md") },
		);
		expect(fact).toMatchObject({ ok: false, why });
	});

	it("says why when the repository or the tree could not be read", async () => {
		const why: Why = { reason: "timeout" };
		const asked: string[][] = [];
		const lost: Fact<never> = { ok: false, why, source };
		const reader = readerAsking(asked, { ok: true, source, value: {} });
		expect(
			await readDocsFiles(reader, { repo: lost, tree: treeOf("docs/a.md") }),
		).toMatchObject({ ok: false, why });
		expect(await readDocsFiles(reader, { repo, tree: lost })).toMatchObject({
			ok: false,
			why,
		});
		expect(asked).toEqual([]);
	});
});
