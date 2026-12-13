// Synthetic: the repository, the tree and the client are made by hand; no request leaves the test.
import { describe, expect, it } from "vitest";
import { FixtureTransport } from "../fetch/fixture.ts";
import { type GithubClient, githubClient } from "../fetch/github.ts";
import { rawUrl } from "../fetch/github-urls.ts";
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

/** What the stub client gives for the bytes of a spreadsheet, by path (one that is not here is not found). */
type Sheets = Record<string, Fact<Uint8Array>>;

function readerAsking(
	asked: string[][],
	answer: FileTexts = {},
	sheets: Sheets = {},
	askedBytes: string[] = [],
): Reader {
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
		getFileBytes: async (
			_owner: string,
			_name: string,
			_ref: string,
			path: string,
		) => {
			askedBytes.push(path);
			return (
				sheets[path] ?? { ok: false, source, why: { reason: "not-found" } }
			);
		},
	} as unknown as GithubClient;
	return {
		host: github,
		run: limiter(1),
		now,
		stopped: {},
	} as unknown as Reader;
}

const bytesOf = (value: Uint8Array): Fact<Uint8Array> => ({
	ok: true,
	source,
	value,
});

/**
 * What the gatherer does not look inside: the bytes of a spreadsheet are kept as they are, so these
 * are the start of a zip with high bytes in it (synthetic), not a whole workbook.
 */
const sheetBytes = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe, 0x00]);
const sheetText = {
	ok: true,
	text: "UEsDBP/+AA==",
	truncated: false,
	encoding: "base64",
} as const;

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

	it("fetches a spreadsheet as bytes and keeps them, as base64 text under its path, with no request for text when that is all there is", async () => {
		const asked: string[][] = [];
		const askedBytes: string[] = [];
		const fact = await readHardwareFiles(
			readerAsking(asked, {}, { "BOM.xlsx": bytesOf(sheetBytes) }, askedBytes),
			{ repo, tree: treeOf("BOM.xlsx") },
		);
		expect(asked).toEqual([]);
		expect(askedBytes).toEqual(["BOM.xlsx"]);
		expect(fact).toMatchObject({ ok: true, value: { "BOM.xlsx": sheetText } });
	});

	it("works through the real client and a recorded transport: the bytes of the file reach the fact intact", async () => {
		const transport = FixtureTransport.fromRecordings([
			{
				url: rawUrl("o", "r", "main", "BOM.xlsx"),
				status: 200,
				headers: {},
				bodyBase64: btoa(String.fromCharCode(...sheetBytes)),
			},
		]);
		const github = githubClient(transport, { now });
		const reader = {
			host: github,
			github,
			transport,
			run: limiter(1),
			now,
			stopped: {},
		} satisfies Reader;
		const fact = await readHardwareFiles(reader, {
			repo,
			tree: treeOf("BOM.xlsx"),
		});
		expect(transport.requested).toEqual([rawUrl("o", "r", "main", "BOM.xlsx")]);
		expect(fact).toMatchObject({ ok: true, value: { "BOM.xlsx": sheetText } });
	});

	it("keeps the spreadsheet beside the files it read as text", async () => {
		const asked: string[][] = [];
		const text = { ok: true, text: "# parts", truncated: false } as const;
		const fact = await readHardwareFiles(
			readerAsking(
				asked,
				{ "docs/bom.md": text },
				{ "BOM.xlsx": bytesOf(sheetBytes) },
			),
			{ repo, tree: treeOf("BOM.xlsx", "docs/bom.md") },
		);
		expect(asked).toEqual([["docs/bom.md"]]);
		expect(fact.ok && Object.keys(fact.value).sort()).toEqual([
			"BOM.xlsx",
			"docs/bom.md",
		]);
	});

	it("says why a spreadsheet could not be fetched, and still reads the others", async () => {
		const text = { ok: true, text: "Part\nXIAO", truncated: false } as const;
		const fact = await readHardwareFiles(
			readerAsking([], { "bom.csv": text }, {}),
			{ repo, tree: treeOf("bom.csv", "bom.xlsx") },
		);
		expect(fact).toMatchObject({
			ok: true,
			value: {
				"bom.csv": text,
				"bom.xlsx": { ok: false, why: { reason: "not-found" } },
			},
		});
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
