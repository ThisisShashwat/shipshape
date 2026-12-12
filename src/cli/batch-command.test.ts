import { join } from "node:path";
import { csvParseRows } from "d3-dsv";
import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { Transport } from "../fetch/transport.ts";
import { stateFileName } from "./batch-state.ts";
import { runWith } from "./test-io.ts";

// The rows name recorded public repositories and recorded pages: the transport answers from the
// fixtures, so no test touches the network. The people, emails and addresses in the files are made up.

async function recorded(): Promise<Transport> {
	return loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
}

const screenshot =
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png";
const snake = "https://github.com/ramazancetinkaya/snake-game";
const snakeAgain = "https://www.github.com/ramazancetinkaya/snake-game.git";
const hiper = "https://github.com/pod4g/hiper";
const livePage = "https://ramazancetinkaya.github.io/snake-game/";
const snakeText =
	"A browser game where you steer a snake around the board to eat food and grow longer.";
const hiperText =
	"A command-line tool that measures how fast a web server answers.";

const header =
	"Full Name,Code URL,Email,Playable URL,Home Address,Screenshot,Description";
const rowOf = (code: string, play: string, text: string, name: string) =>
	`${name},${code},${name.toLowerCase().replace(/\s/g, ".")}@example.test,${play},1 Example Street,${screenshot},"${text}"`;

const rowsFile = [
	header,
	rowOf(snake, livePage, snakeText, "Alice Example"),
	rowOf(hiper, "https://www.npmjs.com/package/hiper", hiperText, "Bob Tester"),
	rowOf(snakeAgain, livePage, snakeText, "Carol Third"),
].join("\n");

const personal = [
	"Alice",
	"Bob",
	"Carol",
	"alice.example@example.test",
	"bob.tester@example.test",
	"carol.third@example.test",
	"Example Street",
	"Full Name",
	"Home Address",
	"Email",
];

const assisted = rules.filter((rule) => rule.mode === "assisted");
const yesToAll = JSON.stringify(
	Object.fromEntries(assisted.map((rule) => [rule.id, "yes"])),
);

const everything = (result: {
	out: string;
	err: string;
	files: Record<string, string>;
}) => [result.out, result.err, ...Object.values(result.files)].join("\n");

describe("batch: the summary of a run", () => {
	it("checks every row, prints a table with the verdicts and the totals, and exits 1 while a row is not ready", async () => {
		const result = await runWith(["batch", "rows.csv"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		expect(result.code).toBe(1);
		expect(result.out).toContain("Row  Verdict");
		expect(result.out).toContain(snake);
		expect(result.out).toContain(hiper);
		expect(result.out).toContain("3 of 3 rows checked:");
		expect(result.folders).toEqual([]);
	});

	it("says each row as it finishes, and how many columns it did not read, on stderr", async () => {
		const { err, out } = await runWith(["batch", "rows.csv"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		expect(err).toContain("row 1 of 3: ");
		expect(err).toContain("row 3 of 3: ");
		expect(err).toContain(
			"shipshape: 3 columns of rows.csv are not ones shipshape reads, and were dropped.",
		);
		expect(out).not.toContain("row 1 of 3");
	});

	it("finds the repository that two rows write differently, and flags both rows", async () => {
		const { files } = await runWith(
			["batch", "rows.csv", "--out", "results", "--json"],
			{
				files: { "rows.csv": rowsFile },
				deps: { transport: await recorded() },
			},
		);
		const status = (row: string, id: string) =>
			JSON.parse(files[`results/row-00${row}.json`] ?? "{}").results.find(
				(r: { ruleId: string }) => r.ruleId === id,
			)?.status;
		expect(
			[1, 2, 3].map((row) => status(String(row), "DUP-SHARED-URL")),
		).toEqual(["warn", "pass", "warn"]);
	});

	it("uses one answers file for every row, so rows can become ready", async () => {
		const result = await runWith(
			["batch", "rows.csv", "--answers", "answers.json", "--out", "results"],
			{
				files: { "rows.csv": rowsFile, "answers.json": yesToAll },
				deps: { transport: await recorded() },
			},
		);
		const summary = csvParseRows(result.files["results/summary.csv"] ?? "");
		expect(summary.map((line) => line[2])).toEqual([
			"verdict",
			"ready",
			"undecided",
			"ready",
		]);
		expect(result.code).toBe(1);
	});

	it("exits 0 when every row is ready", async () => {
		const only = [
			header,
			rowOf(snake, livePage, snakeText, "Alice Example"),
		].join("\n");
		const result = await runWith(
			["batch", "rows.csv", "--answers", "answers.json"],
			{
				files: { "rows.csv": only, "answers.json": yesToAll },
				deps: { transport: await recorded() },
			},
		);
		expect(result.code).toBe(0);
		expect(result.out).toContain(
			"1 of 1 rows checked: 1 ready, 0 needs changes",
		);
	});

	it("colours the verdicts at a terminal, and not with --no-color", async () => {
		const esc = String.fromCharCode(0x1b);
		const deps = { transport: await recorded() };
		const files = { "rows.csv": rowsFile };
		expect(
			(await runWith(["batch", "rows.csv"], { files, color: true, deps })).out,
		).toContain(`${esc}[`);
		expect(
			(
				await runWith(["batch", "rows.csv", "--no-color"], {
					files,
					color: true,
					deps: { transport: await recorded() },
				})
			).out,
		).not.toContain(esc);
	});
});

describe("batch: no one's details are kept", () => {
	it("holds no name, email or address, nor the name of such a column, in anything it prints or writes", async () => {
		const result = await runWith(
			["batch", "rows.csv", "--out", "results", "--md"],
			{
				files: { "rows.csv": rowsFile },
				deps: { transport: await recorded() },
			},
		);
		const all = everything({
			...result,
			files: Object.fromEntries(
				Object.entries(result.files).filter(([path]) => path !== "rows.csv"),
			),
		});
		for (const secret of personal) expect(all, secret).not.toContain(secret);
		expect(result.files["rows.csv"]).toContain("Alice");
	});
});

describe("batch: the folder of results", () => {
	it("writes a report for each row, the summary and the state", async () => {
		const result = await runWith(["batch", "rows.csv", "--out", "results"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		expect(result.folders).toEqual(["results"]);
		expect(Object.keys(result.files).sort()).toEqual([
			"results/batch-state.json",
			"results/row-001.md",
			"results/row-002.md",
			"results/row-003.md",
			"results/summary.csv",
			"rows.csv",
		]);
		expect(result.out).toContain(
			"Results are in results: summary.csv and one report for each row.",
		);
	});

	it("writes each row as the full report and then the review comment, or as JSON", async () => {
		const md = await runWith(["batch", "rows.csv", "--out", "r"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		const text = md.files["r/row-002.md"] ?? "";
		expect(text.startsWith("# shipshape report\n")).toBe(true);
		expect(text).toContain(
			"\n## Review comment to paste\n\nThanks for submitting your project!",
		);
		const json = await runWith(["batch", "rows.csv", "--out", "r", "--json"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		expect(Object.keys(json.files)).toContain("r/row-002.json");
		expect(JSON.parse(json.files["r/row-002.json"] ?? "{}")).toMatchObject({
			schemaVersion: 1,
			submission: { codeUrl: hiper },
		});
	});

	it("writes a summary that a spreadsheet reads: a header and a line for each row", async () => {
		const { files } = await runWith(["batch", "rows.csv", "--out", "results"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		const lines = csvParseRows(files["results/summary.csv"] ?? "");
		expect(lines[0]).toEqual([
			"row",
			"code_url",
			"verdict",
			"failed",
			"warnings",
			"waiting",
			"unreadable",
			"passed",
			"not_applicable",
		]);
		expect(lines.slice(1).map((line) => [line[0], line[1]])).toEqual([
			["1", snake],
			["2", hiper],
			["3", snakeAgain],
		]);
	});

	it("pads the row numbers to the width of the file", async () => {
		const result = await runWith(["batch", "rows.csv", "--out", "r"], {
			files: { "rows.csv": rowsFile },
			deps: { transport: await recorded() },
		});
		expect(
			Object.keys(result.files).some((path) => path.endsWith("row-001.md")),
		).toBe(true);
	});

	it("does not overwrite what is in the folder, and does not start in a folder of an earlier run", async () => {
		const deps = { transport: await recorded() };
		const clash = await runWith(["batch", "rows.csv", "--out", "results"], {
			files: { "rows.csv": rowsFile, "results/row-002.md": "mine" },
			deps,
		});
		expect(clash.code).toBe(4);
		expect(clash.err).toContain(
			`${join("results", "row-002.md")} is there already, and a new run does not overwrite it.`,
		);
		expect(clash.files["results/row-002.md"]).toBe("mine");

		const summary = await runWith(["batch", "rows.csv", "--out", "results"], {
			files: { "rows.csv": rowsFile, "results/summary.csv": "mine" },
			deps,
		});
		expect(summary.code).toBe(4);
		expect(summary.files["results/summary.csv"]).toBe("mine");

		const earlier = await runWith(["batch", "rows.csv", "--out", "results"], {
			files: {
				"rows.csv": rowsFile,
				[`results/${stateFileName}`]: "{}",
			},
			deps,
		});
		expect(earlier.code).toBe(4);
		expect(earlier.err).toContain("holds the results of an earlier run");
		expect(earlier.err).toContain(
			"Add --resume to continue it, or choose another folder.",
		);
	});
});

describe("batch: a file that cannot be used stops everything before a request", () => {
	async function refused(text: string, args: string[] = []) {
		const asked: string[] = [];
		const fetchStub = (async (url: unknown) => {
			asked.push(String(url));
			return new Response("{}");
		}) as typeof fetch;
		const result = await runWith(["batch", "rows.csv", ...args], {
			files: { "rows.csv": text },
			deps: { fetch: fetchStub },
		});
		expect(asked).toEqual([]);
		expect(result.out).toBe("");
		return result;
	}

	it("says which rows are wrong, all of them", async () => {
		const { code, err } = await refused(
			"Code URL,Type,Email\n,cli,a@example.test\nhttps://github.com/a/b,spaceship,b@example.test\nhttps://github.com/a/c,cli,c@example.test",
		);
		expect(code).toBe(4);
		expect(err).toContain(
			"rows.csv has rows that cannot be used, so nothing was checked:",
		);
		expect(err).toContain("Row 1 has no Code URL.");
		expect(err).toContain("Row 2 'spaceship' is not a project type.");
		expect(err).toContain("Fix them and run the command again.");
		expect(err).not.toMatch(/example\.test/);
	});

	it("says when there is no Code URL column, without naming the columns it has", async () => {
		const { code, err } = await refused(
			"Full Name,Email\nAlice Example,alice@example.test",
		);
		expect(code).toBe(4);
		expect(err).toContain(
			'Name the column that holds the repository link "Code URL"',
		);
		expect(err).not.toMatch(/Full Name|Email|Alice/);
	});

	it("says when the file is empty, has no rows, or is not there", async () => {
		expect((await refused("")).err).toContain("rows.csv: The file is empty.");
		expect((await refused("Code URL")).err).toContain(
			"rows.csv has no rows to check.",
		);
		const missing = await runWith(["batch", "nope.csv"], {});
		expect(missing.code).toBe(4);
		expect(missing.err).toContain("the file nope.csv cannot be read:");
	});

	it("says when the answers file is wrong, before anything is read", async () => {
		const result = await runWith(["batch", "rows.csv", "--answers", "a.json"], {
			files: { "rows.csv": rowsFile, "a.json": '{"CODE-FUL": "yes"}' },
			deps: { transport: await recorded() },
		});
		expect(result.code).toBe(4);
		expect(result.err).toContain(
			"'CODE-FUL' is not the id of a rule that takes an answer.",
		);
		expect(result.out).toBe("");
	});
});

/** A transport that answers from the fixtures until GitHub's limit "runs out": after `allowed` repositories every GitHub API request is refused. */
function limitedAfter(inner: Transport, allowed: number): Transport {
	let repositories = 0;
	return {
		kind: inner.kind,
		get: async (url, options) => {
			if (/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+$/.test(url)) {
				repositories += 1;
			}
			if (repositories > allowed && url.startsWith("https://api.github.com/")) {
				return {
					readable: true,
					url,
					status: 403,
					headers: {
						"x-ratelimit-limit": "60",
						"x-ratelimit-remaining": "0",
						"x-ratelimit-reset": String(
							Date.parse("2026-12-12T13:00:00Z") / 1000,
						),
					},
					body: '{"message":"API rate limit exceeded"}',
					truncated: false,
					redirects: [],
					timing: { firstByteMs: 1, totalMs: 1 },
				};
			}
			return inner.get(url, options);
		},
		probe: (url, options) => inner.probe(url, options),
		loadImage: (url) => inner.loadImage(url),
	};
}

describe("batch: GitHub's limit stops a run, and --resume goes on", () => {
	const files = { "rows.csv": rowsFile };

	it("stops before the row that ran into the limit, keeps the rows done, and says how to go on", async () => {
		const result = await runWith(["batch", "rows.csv", "--out", "results"], {
			files,
			deps: { transport: limitedAfter(await recorded(), 1) },
		});
		expect(result.code).toBe(4);
		expect(result.out).toContain("1 of 3 rows checked:");
		expect(result.out).toContain(
			"Stopped before row 2: GitHub's request limit is used up until 2026-12-12 13:00 UTC.",
		);
		expect(result.err).toContain("shipshape: stopped before row 2:");
		expect(result.err).toContain(
			"1 of 3 rows are done. Run the same command with --resume to continue.",
		);
		expect(result.err).toContain("GITHUB_TOKEN");
		expect(Object.keys(result.files).sort()).toEqual([
			"results/batch-state.json",
			"results/row-001.md",
			"results/summary.csv",
			"rows.csv",
		]);
	});

	it("does not tell a person with a token to get one, and says nothing is saved without --out", async () => {
		const withToken = await runWith(["batch", "rows.csv", "--out", "r"], {
			files,
			env: { GITHUB_TOKEN: "ghp_x" },
			deps: { transport: limitedAfter(await recorded(), 1) },
		});
		expect(withToken.err).not.toContain("GITHUB_TOKEN");
		const unsaved = await runWith(["batch", "rows.csv"], {
			files,
			deps: { transport: limitedAfter(await recorded(), 1) },
		});
		expect(unsaved.code).toBe(4);
		expect(unsaved.err).toContain(
			"Nothing was saved, because no --out folder was given",
		);
	});

	it("continues with the rows that are not done, leaves the finished ones as they are, and ends with the whole summary", async () => {
		const stopped = await runWith(["batch", "rows.csv", "--out", "results"], {
			files,
			deps: { transport: limitedAfter(await recorded(), 1) },
		});
		const first = stopped.files["results/row-001.md"];
		const resumed = await runWith(
			["batch", "rows.csv", "--out", "results", "--resume"],
			{ files: stopped.files, deps: { transport: await recorded() } },
		);
		expect(resumed.files["results/row-001.md"]).toBe(first);
		expect(Object.keys(resumed.files).sort()).toEqual([
			"results/batch-state.json",
			"results/row-001.md",
			"results/row-002.md",
			"results/row-003.md",
			"results/summary.csv",
			"rows.csv",
		]);
		expect(resumed.err).toContain("row 2 of 3: ");
		expect(resumed.err).not.toContain("row 1 of 3: ");
		expect(resumed.out).toContain("3 of 3 rows checked:");
		expect(resumed.code).toBe(1);
		const lines = csvParseRows(resumed.files["results/summary.csv"] ?? "");
		expect(lines.slice(1).map((line) => line[0])).toEqual(["1", "2", "3"]);
	});

	it("still finds the repository a skipped row shares with a row it checks", async () => {
		const stopped = await runWith(
			["batch", "rows.csv", "--out", "results", "--json"],
			{
				files,
				deps: { transport: limitedAfter(await recorded(), 1) },
			},
		);
		const resumed = await runWith(
			["batch", "rows.csv", "--out", "results", "--resume", "--json"],
			{ files: stopped.files, deps: { transport: await recorded() } },
		);
		const third = JSON.parse(resumed.files["results/row-003.json"] ?? "{}");
		const shared = third.results.find(
			(r: { ruleId: string }) => r.ruleId === "DUP-SHARED-URL",
		);
		expect(shared.status).toBe("warn");
		expect(shared.summary).toContain(
			"2 rows use this repository (rows 1 and 3 (this one))",
		);
	});

	it("is done when every row was done: it rewrites the summary and asks for nothing", async () => {
		const done = await runWith(["batch", "rows.csv", "--out", "results"], {
			files,
			deps: { transport: await recorded() },
		});
		const asked: string[] = [];
		const fetchStub = (async (url: unknown) => {
			asked.push(String(url));
			return new Response("{}");
		}) as typeof fetch;
		const again = await runWith(
			["batch", "rows.csv", "--out", "results", "--resume"],
			{
				files: done.files,
				deps: { fetch: fetchStub },
			},
		);
		expect(asked).toEqual([]);
		expect(again.out).toContain("3 of 3 rows checked:");
		expect(again.files["results/summary.csv"]).toBe(
			done.files["results/summary.csv"],
		);
	});

	it("refuses --resume without an earlier run, for another file, and for a state that is not ours", async () => {
		const none = await runWith(
			["batch", "rows.csv", "--out", "results", "--resume"],
			{ files },
		);
		expect(none.code).toBe(4);
		expect(none.err).toContain(
			"--resume needs the --out folder of an earlier run, and results holds none",
		);

		const done = await runWith(["batch", "rows.csv", "--out", "results"], {
			files,
			deps: { transport: limitedAfter(await recorded(), 1) },
		});
		const other = [header, rowOf(hiper, "", hiperText, "Dan Other")].join("\n");
		const different = await runWith(
			["batch", "other.csv", "--out", "results", "--resume"],
			{
				files: { ...done.files, "other.csv": other },
			},
		);
		expect(different.code).toBe(4);
		expect(different.err).toContain("holds the results for a different file");

		const broken = await runWith(
			["batch", "rows.csv", "--out", "results", "--resume"],
			{
				files: { ...done.files, [`results/${stateFileName}`]: "[]" },
			},
		);
		expect(broken.code).toBe(4);
		expect(broken.err).toContain(
			"batch-state.json is not one that shipshape wrote.",
		);
	});
});
