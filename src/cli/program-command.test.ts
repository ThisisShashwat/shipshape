import { describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { runWith } from "./test-io.ts";

// Check and batch against a program's pack, and the list of programs. The Code URLs name recorded
// public repositories and the Playable URLs recorded pages, so no test touches the network.

async function recorded() {
	return loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
}

const snake = "https://github.com/ramazancetinkaya/snake-game";
const livePage = "https://ramazancetinkaya.github.io/snake-game/";
const checkArgs = ["check", snake, "--playable", livePage];

describe("programs", () => {
	it("lists every program with its option, where its rules come from and the rules", async () => {
		const { code, out, err } = await runWith(["programs"]);
		expect(code).toBe(0);
		expect(err).toBe("");
		for (const pack of programs) {
			expect(out).toContain(`${pack.name}  --program ${pack.id}`);
			expect(out).toContain(`from ${pack.page}, read ${pack.readOn}`);
			for (const rule of pack.rules) expect(out).toContain(rule.id);
		}
		expect(out).toContain("Check against one with: shipshape check <code-url>");
	});

	it("lists them as JSON with the sentence and page of each rule", async () => {
		const { code, out } = await runWith(["programs", "--json"]);
		const listed = JSON.parse(out);
		expect(code).toBe(0);
		expect(listed.schemaVersion).toBe(1);
		expect(listed.programs.map((p: { id: string }) => p.id)).toEqual(
			programs.map((pack) => pack.id),
		);
		const gerbers = listed.programs
			.flatMap((p: { rules: { id: string }[] }) => p.rules)
			.find((rule: { id: string }) => rule.id === "PROG-MACONDO-4");
		expect(gerbers).toMatchObject({
			level: "recommended",
			onlyFor: "a KiCad PCB project",
			page: "https://macondo.hackclub.com/docs/submitting-design",
		});
		expect(gerbers.says).toContain("gerbers.zip");
	});

	it("says each program's status and the day it was read, an ended program included", async () => {
		const { out } = await runWith(["programs"]);
		const block = (name: string) =>
			out.split("\n\n").find((one) => one.startsWith(`${name}  --program`));
		expect(block("Macondo")).toContain("  status: ended, as of 2026-12-17\n");
		expect(block("Torque")).toContain(
			"  status: ongoing, ends 2026-12-30 (as of 2026-12-17)\n",
		);
		expect(block("Twisted")).toContain("  status: ongoing, as of 2026-12-13\n");
		expect(block("You Spud, We Spud")).toContain(
			"  status: not in Hack Club's list of programs, as of 2026-12-13\n",
		);
		expect(out.match(/^ {2}status: /gm)).toHaveLength(programs.length);
	});

	it("gives the status and its day in the JSON list", async () => {
		const { out } = await runWith(["programs", "--json"]);
		const listed = JSON.parse(out);
		const byId = new Map<string, Record<string, unknown>>(
			listed.programs.map((p: { id: string }) => [p.id, p]),
		);
		expect(byId.get("macondo")).toMatchObject({
			status: "ended",
			statusObserved: "2026-12-17",
			endDate: "2026-08-15",
		});
		expect(byId.get("spud")).toMatchObject({ status: "unlisted" });
		expect(byId.get("twisted")).not.toHaveProperty("endDate");
		for (const pack of programs) {
			expect(byId.get(pack.id), pack.id).toMatchObject({
				status: pack.status,
				statusObserved: pack.statusObserved,
				...(pack.endDate === undefined ? {} : { endDate: pack.endDate }),
			});
		}
	});
});

describe("check --program", () => {
	it("puts the program's rules in the report and lets a required one that fails decide the verdict", async () => {
		const { code, out } = await runWith(
			[...checkArgs, "--program", "spud", "--json"],
			{
				deps: { transport: await recorded() },
			},
		);
		const report = JSON.parse(out);
		expect(report.program).toMatchObject({
			id: "spud",
			name: "You Spud, We Spud",
			readOn: "2026-12-12",
		});
		const size = report.program.results.find(
			(r: { ruleId: string }) => r.ruleId === "PROG-SPUD-4",
		);
		expect(size).toMatchObject({ status: "fail", level: "required" });
		expect(size.says).toContain("real files as they sit on disk");
		expect(report.verdict).toBe("needs-changes");
		expect(code).toBe(1);
	});

	it("takes the program in any case", async () => {
		const { out } = await runWith(
			[...checkArgs, "--program", "SPUD", "--json"],
			{
				deps: { transport: await recorded() },
			},
		);
		expect(JSON.parse(out).program.id).toBe("spud");
	});

	it("shows the program's rules in the readable report and the Markdown report", async () => {
		const text = await runWith([...checkArgs, "--program", "spud"], {
			deps: { transport: await recorded() },
		});
		expect(text.out).toContain("Rules of You Spud, We Spud");
		expect(text.out).toContain("PROG-SPUD-4");
		const md = await runWith([...checkArgs, "--program", "spud", "--md"], {
			deps: { transport: await recorded() },
		});
		expect(md.out).toContain("## Rules of You Spud, We Spud");
	});

	it("names the program in the review comment", async () => {
		const { out } = await runWith(
			[...checkArgs, "--program", "spud", "--comment"],
			{
				deps: { transport: await recorded() },
			},
		);
		expect(out).toContain("and the rules of You Spud, We Spud.");
		expect(out).toContain("(rule of You Spud, We Spud)");
	});

	it("adds nothing to a report when no program is chosen", async () => {
		const { out } = await runWith([...checkArgs, "--json"], {
			deps: { transport: await recorded() },
		});
		expect(JSON.parse(out)).not.toHaveProperty("program");
	});

	it("says which programs there are when the id is not one, and checks nothing", async () => {
		const result = await runWith([...checkArgs, "--program", "nope"]);
		expect(result.code).toBe(4);
		expect(result.out).toBe("");
		expect(result.err).toContain(
			"'nope' is not a program shipshape has rules for",
		);
		expect(result.err).toContain("macondo");
	});
});

describe("batch --program", () => {
	const rows = `Code URL,Playable URL\n${snake},${livePage}\n`;
	const files = { "rows.csv": rows };

	it("checks every row against the program and writes it into each report", async () => {
		const result = await runWith(
			["batch", "rows.csv", "--program", "spud", "--out", "results"],
			{ files, deps: { transport: await recorded() } },
		);
		expect(result.code).toBe(1);
		expect(result.files["results/row-001.md"]).toContain(
			"## Rules of You Spud, We Spud",
		);
		expect(
			JSON.parse(result.files["results/batch-state.json"] ?? "{}"),
		).toMatchObject({ program: "spud" });
	});

	it("writes no program into the state of a run without one", async () => {
		const result = await runWith(["batch", "rows.csv", "--out", "results"], {
			files,
			deps: { transport: await recorded() },
		});
		expect(
			JSON.parse(result.files["results/batch-state.json"] ?? "{}"),
		).not.toHaveProperty("program");
	});

	it("continues a run only with the program it began with", async () => {
		const first = await runWith(
			["batch", "rows.csv", "--program", "spud", "--out", "results"],
			{ files, deps: { transport: await recorded() } },
		);
		const other = await runWith(
			[
				"batch",
				"rows.csv",
				"--program",
				"macondo",
				"--out",
				"results",
				"--resume",
			],
			{ files: first.files, deps: { transport: await recorded() } },
		);
		expect(other.code).toBe(4);
		expect(other.err).toContain(
			"holds rows checked with --program spud, and this command uses --program macondo",
		);
		const none = await runWith(
			["batch", "rows.csv", "--out", "results", "--resume"],
			{ files: first.files, deps: { transport: await recorded() } },
		);
		expect(none.code).toBe(4);
		expect(none.err).toContain("and this command uses no program");
		const same = await runWith(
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
		expect(same.code).toBe(1);
		expect(same.out).toContain("1 of 1 rows checked:");
	});

	it("refuses a program that does not exist before reading anything", async () => {
		const result = await runWith(["batch", "rows.csv", "--program", "nope"], {
			files,
		});
		expect(result.code).toBe(4);
		expect(result.err).toContain("'nope' is not a program");
	});
});
