// Synthetic: the repository, the tree and the client are made by hand; no request leaves the test.
import { describe, expect, it } from "vitest";
import type { GithubClient } from "../fetch/github.ts";
import type { Fact, Source } from "../model/fact.ts";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import { readHardwareFiles } from "./gather-hardware.ts";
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
	return { github, run: limiter(1), now, stopped: {} } as unknown as Reader;
}

describe("readHardwareFiles", () => {
	it("asks for the bill of materials and the schematic, and keeps what it gets", async () => {
		const asked: string[][] = [];
		const text = { ok: true, text: "Part\nXIAO", truncated: false } as const;
		const fact = await readHardwareFiles(
			readerAsking(asked, { "bom.csv": text }),
			{ repo, tree: treeOf("bom.csv", "a.kicad_sch", "README.md") },
		);
		expect(asked).toEqual([["bom.csv", "a.kicad_sch"]]);
		expect(fact).toMatchObject({ ok: true, value: { "bom.csv": text } });
	});

	it("names a spreadsheet and asks for nothing when that is all there is", async () => {
		const asked: string[][] = [];
		const fact = await readHardwareFiles(readerAsking(asked), {
			repo,
			tree: treeOf("BOM.xlsx"),
		});
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({
			ok: true,
			value: {
				"BOM.xlsx": {
					ok: false,
					why: { reason: "unreadable-format", detail: "a spreadsheet (.xlsx)" },
				},
			},
		});
	});

	it("keeps the named spreadsheet beside the files it did read", async () => {
		const asked: string[][] = [];
		const fact = await readHardwareFiles(readerAsking(asked, {}), {
			repo,
			tree: treeOf("BOM.xlsx", "docs/bom.md"),
		});
		expect(asked).toEqual([["docs/bom.md"]]);
		expect(fact.ok && Object.keys(fact.value)).toEqual(["BOM.xlsx"]);
	});

	it("asks for nothing when the tree holds none of these files", async () => {
		const asked: string[][] = [];
		const fact = await readHardwareFiles(readerAsking(asked), {
			repo,
			tree: treeOf("README.md", "case.stl"),
		});
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: {} });
	});

	it("carries the reason when the tree could not be read", async () => {
		const tree: Fact<TreeFacts> = {
			ok: false,
			source,
			why: { reason: "not-found" },
		};
		const asked: string[][] = [];
		const fact = await readHardwareFiles(readerAsking(asked), { repo, tree });
		expect(fact).toMatchObject({ ok: false, why: { reason: "not-found" } });
		expect(asked).toEqual([]);
	});

	it("carries the reason when the repository could not be read", async () => {
		const gone: Fact<RepoFacts> = {
			ok: false,
			source,
			why: { reason: "forbidden" },
		};
		const fact = await readHardwareFiles(readerAsking([]), {
			repo: gone,
			tree: treeOf("bom.csv"),
		});
		expect(fact).toMatchObject({ ok: false, why: { reason: "forbidden" } });
	});
});
