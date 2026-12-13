// Synthetic: the repository, the tree and the client are made by hand; no request leaves the test.
import { describe, expect, it } from "vitest";
import type { GithubClient } from "../fetch/github.ts";
import type { Fact, Source, Why } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { readLicenseFile } from "./gather-license.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";

const now = () => new Date("2026-12-12T12:00:00Z");
const source: Source = {
	label: "x",
	url: "https://github.com/o/r",
	readAt: now().toISOString(),
};
const repoWith = (license?: string): Fact<RepoFacts> => ({
	ok: true,
	source,
	value: {
		owner: "o",
		name: "r",
		defaultBranch: "main",
		htmlUrl: "https://github.com/o/r",
		...(license === undefined ? {} : { license }),
	} as RepoFacts,
});
const treeOf = (...paths: string[]): Fact<TreeFacts> => ({
	ok: true,
	source,
	value: {
		entries: paths.map((path) => ({ path, type: "blob" as const })),
		truncated: false,
		empty: false,
	},
});

function readerAsking(asked: string[][], answer: FileTexts = {}): Reader {
	const github = {
		rateLimit: () => undefined,
		getFileTexts: async (
			_owner: string,
			_name: string,
			_ref: string,
			paths: string[],
		) => {
			asked.push(paths);
			return { ok: true, source, value: answer } as Fact<FileTexts>;
		},
	} as unknown as GithubClient;
	return {
		host: github,
		run: limiter(1),
		now,
		stopped: {},
	} as unknown as Reader;
}

describe("readLicenseFile", () => {
	it("reads the license file when GitHub named no license, and keeps what it gets", async () => {
		const asked: string[][] = [];
		const text = {
			ok: true,
			text: "All rights reserved.",
			truncated: false,
		} as const;
		const fact = await readLicenseFile(readerAsking(asked, { LICENSE: text }), {
			repo: repoWith(),
			tree: treeOf("README.md", "LICENSE", "LICENSE-MIT"),
		});
		expect(asked).toEqual([["LICENSE"]]);
		expect(fact).toMatchObject({ ok: true, value: { LICENSE: text } });
	});

	it("reads the first license file when the repository has several", async () => {
		const asked: string[][] = [];
		await readLicenseFile(readerAsking(asked), {
			repo: repoWith(),
			tree: treeOf("src/license.ts", "LICENSE-MIT", "LICENSE-APACHE"),
		});
		expect(asked).toEqual([["LICENSE-MIT"]]);
	});

	it("asks for nothing when GitHub named the license", async () => {
		const asked: string[][] = [];
		const fact = await readLicenseFile(readerAsking(asked), {
			repo: repoWith("MIT"),
			tree: treeOf("LICENSE"),
		});
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: {} });
	});

	it("asks for nothing when there is no license file, and a source file named license is not one", async () => {
		const asked: string[][] = [];
		const fact = await readLicenseFile(readerAsking(asked), {
			repo: repoWith(),
			tree: treeOf("README.md", "src/analyse/license.ts"),
		});
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: {} });
	});

	it("says why when the repository or the tree could not be read", async () => {
		const why: Why = { reason: "timeout" };
		const asked: string[][] = [];
		const lost = (url: string): Fact<never> => ({
			ok: false,
			why,
			source: { ...source, url },
		});
		expect(
			await readLicenseFile(readerAsking(asked), {
				repo: lost("https://github.com/o/r"),
				tree: treeOf("LICENSE"),
			}),
		).toMatchObject({ ok: false, why });
		expect(
			await readLicenseFile(readerAsking(asked), {
				repo: repoWith(),
				tree: lost("https://github.com/o/r"),
			}),
		).toMatchObject({ ok: false, why });
		expect(asked).toEqual([]);
	});
});
