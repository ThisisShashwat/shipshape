import { describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { FixtureTransport } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { ProgramPack } from "../model/program.ts";
import { runWith } from "./test-io.ts";

// `--program-file`: a pack someone wrote, read from a file. The same pack, built in or read from a
// file, must give the same results. The Code URLs name recorded public repositories, so no test
// touches the network; the packs written here from the built-in ones are synthetic (another id).

const snake = "https://github.com/ramazancetinkaya/snake-game";
const livePage = "https://ramazancetinkaya.github.io/snake-game/";
const interphase = "https://github.com/Durburz/interphase";

async function recorded() {
	return loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		fixtureFolder("Durburz__interphase"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
}

/** A built-in pack under another id, with its rules numbered to match: the pack a person would write. */
function ownCopy(pack: ProgramPack): ProgramPack {
	const id = `my${pack.id}`;
	return {
		...pack,
		id,
		rules: pack.rules.map((rule, index) => ({
			...rule,
			id: `PROG-${id.toUpperCase()}-${index + 1}`,
		})),
	};
}

const fileOf = (pack: ProgramPack) => JSON.stringify(pack, null, 2);

type Json = {
	verdict: string;
	program: {
		id: string;
		name: string;
		page: string;
		readOn: string;
		results: { ruleId: string }[];
		counts: unknown;
	};
};

/** The program part of a report, with the rule ids left out (they carry the pack's id). */
const withoutIds = (report: Json) => ({
	verdict: report.verdict,
	name: report.program.name,
	page: report.program.page,
	readOn: report.program.readOn,
	counts: report.program.counts,
	results: report.program.results.map((result) => ({
		...result,
		ruleId: undefined,
	})),
});

describe("check --program-file", () => {
	const projects = [
		["a software project", ["check", snake, "--playable", livePage]],
		["a hardware project", ["check", interphase]],
	] as const;

	for (const pack of programs) {
		for (const [name, args] of projects) {
			it(`${pack.id}: a pack file gives the same results as the pack built in, for ${name}`, async () => {
				const builtIn = await runWith(
					[...args, "--program", pack.id, "--json"],
					{
						deps: { transport: await recorded() },
					},
				);
				const fromFile = await runWith(
					[...args, "--program-file", "pack.json", "--json"],
					{
						files: { "pack.json": fileOf(ownCopy(pack)) },
						deps: { transport: await recorded() },
					},
				);
				expect(fromFile.err).toBe("");
				expect(fromFile.code).toBe(builtIn.code);
				const mine = JSON.parse(fromFile.out) as Json;
				expect(mine.program.id).toBe(`my${pack.id}`);
				expect(withoutIds(mine)).toEqual(withoutIds(JSON.parse(builtIn.out)));
			});
		}
	}

	it("shows the pack's rules under its name in the readable report", async () => {
		const result = await runWith(
			[...projects[0][1], "--program-file", "pack.json", "--md"],
			{
				files: { "pack.json": fileOf(ownCopy(programs[4] as ProgramPack)) },
				deps: { transport: await recorded() },
			},
		);
		expect(result.out).toContain("## Rules of You Spud, We Spud");
		expect(result.out).toContain("PROG-MYSPUD-4");
	});

	const nothingToRead = () => FixtureTransport.fromRecordings([]);

	it("says when the file cannot be read, and checks nothing", async () => {
		const result = await runWith(
			[...projects[0][1], "--program-file", "nope.json"],
			{ deps: { transport: nothingToRead() } },
		);
		expect(result.code).toBe(4);
		expect(result.out).toBe("");
		expect(result.err).toContain("the program file nope.json cannot be read");
	});

	it("says every reason a pack is wrong, with the file's name, and checks nothing", async () => {
		const broken = {
			...ownCopy(programs[0] as ProgramPack),
			name: "",
			page: "http://x.org",
		};
		const result = await runWith(
			[...projects[0][1], "--program-file", "pack.json"],
			{
				files: { "pack.json": fileOf(broken) },
				deps: { transport: nothingToRead() },
			},
		);
		expect(result.code).toBe(4);
		expect(result.err).toContain("pack.json is not a program pack:");
		expect(result.err).toContain("the pack's name must be");
		expect(result.err).toContain("the pack's page must be an https address");
	});

	it("says when the file is not JSON", async () => {
		const result = await runWith(
			[...projects[0][1], "--program-file", "pack.json"],
			{
				files: { "pack.json": "not json" },
				deps: { transport: nothingToRead() },
			},
		);
		expect(result.code).toBe(4);
		expect(result.err).toContain("The text is not JSON");
	});

	it("refuses the id of a program shipshape has rules for", async () => {
		const result = await runWith(
			[...projects[0][1], "--program-file", "pack.json"],
			{
				files: { "pack.json": fileOf(programs[2] as ProgramPack) },
				deps: { transport: nothingToRead() },
			},
		);
		expect(result.code).toBe(4);
		expect(result.err).toContain(
			"the id 'macondo' is the id of a program shipshape has rules for",
		);
	});

	it("is not taken together with --program", async () => {
		const result = await runWith([
			...projects[0][1],
			"--program",
			"spud",
			"--program-file",
			"pack.json",
		]);
		expect(result.code).toBe(4);
		expect(result.err).toContain(
			"Choose one of --program and --program-file, not both.",
		);
	});

	it("is an option of check and batch only", async () => {
		const result = await runWith(["rules", "--program-file", "pack.json"]);
		expect(result.code).toBe(4);
		expect(result.err).toContain(
			"--program-file is an option of the check and batch commands.",
		);
	});
});

describe("batch --program-file", () => {
	const rows = `Code URL,Playable URL\n${snake},${livePage}\n`;
	const pack = ownCopy(programs[4] as ProgramPack);
	const files = { "rows.csv": rows, "pack.json": fileOf(pack) };
	const begin = async () =>
		runWith(
			["batch", "rows.csv", "--program-file", "pack.json", "--out", "results"],
			{ files, deps: { transport: await recorded() } },
		);

	it("checks every row against the pack and writes it into each report and the state", async () => {
		const result = await begin();
		expect(result.code).toBe(1);
		expect(result.files["results/row-001.md"]).toContain(
			"## Rules of You Spud, We Spud",
		);
		const state = JSON.parse(result.files["results/batch-state.json"] ?? "{}");
		expect(state.program).toBe("myspud");
		expect(state.programHash).toMatch(/^[0-9a-f]{16}$/);
	});

	it("continues a run with the same file, and only that", async () => {
		const first = await begin();
		const resume = [
			"batch",
			"rows.csv",
			"--program-file",
			"pack.json",
			"--out",
			"results",
			"--resume",
		];
		const same = await runWith(resume, {
			files: first.files,
			deps: { transport: await recorded() },
		});
		expect(same.code).toBe(1);
		expect(same.out).toContain("1 of 1 rows checked:");

		const edited = { ...pack, name: pack.name, readOn: "2026-12-13" };
		const changed = await runWith(resume, {
			files: { ...first.files, "pack.json": fileOf(edited) },
			deps: { transport: await recorded() },
		});
		expect(changed.code).toBe(4);
		expect(changed.err).toContain(
			"holds rows checked with an earlier version of the pack in pack.json",
		);

		const builtIn = await runWith(
			[
				"batch",
				"rows.csv",
				"--program",
				"spud",
				"--out",
				"results",
				"--resume",
			],
			{ files: first.files, deps: { transport: await recorded() } },
		);
		expect(builtIn.code).toBe(4);
		expect(builtIn.err).toContain(
			"holds rows checked with a --program-file pack with the id myspud, and this command uses --program spud",
		);
	});

	it("does not continue a run of a built-in program with a file", async () => {
		const first = await runWith(
			["batch", "rows.csv", "--program", "spud", "--out", "results"],
			{ files, deps: { transport: await recorded() } },
		);
		const result = await runWith(
			[
				"batch",
				"rows.csv",
				"--program-file",
				"pack.json",
				"--out",
				"results",
				"--resume",
			],
			{
				files: { ...first.files, ...files },
				deps: { transport: await recorded() },
			},
		);
		expect(result.code).toBe(4);
		expect(result.err).toContain(
			"holds rows checked with --program spud, and this command uses a --program-file pack with the id myspud",
		);
	});

	it("refuses a file that is not a pack before reading anything", async () => {
		const result = await runWith(
			["batch", "rows.csv", "--program-file", "pack.json"],
			{
				files: { ...files, "pack.json": "{}" },
				deps: { transport: FixtureTransport.fromRecordings([]) },
			},
		);
		expect(result.code).toBe(4);
		expect(result.err).toContain("pack.json is not a program pack:");
	});
});
