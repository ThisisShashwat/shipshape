// Synthetic: the repository, the tree and the client are made by hand; no request leaves the test.
import { describe, expect, it } from "vitest";
import { pagesRead } from "../catalogue/thresholds.ts";
import type { GithubClient } from "../fetch/github.ts";
import type { Fact, Source, Why } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { readPages } from "./gather-pages.ts";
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

describe("readPages", () => {
	it("reads the HTML pages of the tree, the nearest the top first, and keeps what it gets", async () => {
		const asked: string[][] = [];
		const answer: FileTexts = {
			"index.html": { ok: true, text: "<h1>Hi</h1>", truncated: false },
		};
		const fact = await readPages(
			readerAsking(asked, { ok: true, source, value: answer }),
			{
				repo,
				tree: treeOf("README.md", "blog/post.html", "index.html", "app.js"),
			},
		);
		expect(asked).toEqual([["index.html", "blog/post.html"]]);
		expect(fact).toMatchObject({ ok: true, value: answer });
	});

	it("asks for nothing, and says there are no pages, when the repository has none", async () => {
		const asked: string[][] = [];
		const fact = await readPages(
			readerAsking(asked, { ok: true, source, value: {} }),
			{ repo, tree: treeOf("README.md", "src/a.ts") },
		);
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: {} });
	});

	it(`asks for at most ${pagesRead} pages, in one call`, async () => {
		const asked: string[][] = [];
		const paths = Array.from({ length: pagesRead + 3 }, (_, i) => `p${i}.html`);
		await readPages(readerAsking(asked, { ok: true, source, value: {} }), {
			repo,
			tree: treeOf(...paths),
		});
		expect(asked).toHaveLength(1);
		expect(asked[0]).toHaveLength(pagesRead);
	});

	it("passes on the failure of the read", async () => {
		const why: Why = { reason: "rate-limited" };
		const fact = await readPages(readerAsking([], { ok: false, why, source }), {
			repo,
			tree: treeOf("index.html"),
		});
		expect(fact).toMatchObject({ ok: false, why });
	});

	it("says why when the repository or the tree could not be read", async () => {
		const why: Why = { reason: "timeout" };
		const asked: string[][] = [];
		const lost: Fact<never> = { ok: false, why, source };
		const reader = readerAsking(asked, { ok: true, source, value: {} });
		expect(
			await readPages(reader, { repo: lost, tree: treeOf("index.html") }),
		).toMatchObject({ ok: false, why });
		expect(await readPages(reader, { repo, tree: lost })).toMatchObject({
			ok: false,
			why,
		});
		expect(asked).toEqual([]);
	});
});
