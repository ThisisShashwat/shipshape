import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { runWith } from "./test-io.ts";

// The Code URL names a recorded public repository and the Playable URL a recorded page: the
// transport answers from the fixtures, so no test touches the network.
const recorded = () =>
	loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);

const snakeGame = "https://github.com/ramazancetinkaya/snake-game";
const snakeArgs = [
	"check",
	snakeGame,
	"--playable",
	"https://ramazancetinkaya.github.io/snake-game/",
	"--screenshot",
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png",
	"--description",
	"A browser game where you steer a snake around the board to eat food and grow longer.",
];
const answeredYes = JSON.stringify(
	Object.fromEntries(
		rules
			.filter((rule) => rule.mode === "assisted")
			.map((rule) => [rule.id, "yes"]),
	),
);

type Saved = {
	verdict: string;
	results: { ruleId: string; status: string }[];
	submission: { codeUrl: string };
};

/** The JSON report of a check of the recorded project, as `--json` writes it. */
async function jsonReport(more: string[] = [], files = {}): Promise<string> {
	const { out } = await runWith([...snakeArgs, ...more, "--json"], {
		files,
		deps: { transport: await recorded() },
	});
	return out;
}

describe("check --compare", () => {
	it("says on standard error what changed since the earlier report, and leaves the report and the exit code alone", async () => {
		const earlier = await jsonReport();
		const withFile = await runWith(
			[...snakeArgs, "--answers", "answers.json", "--compare", "before.json"],
			{
				files: { "before.json": earlier, "answers.json": answeredYes },
				deps: { transport: await recorded() },
			},
		);
		const without = await runWith([...snakeArgs, "--answers", "answers.json"], {
			files: { "answers.json": answeredYes },
			deps: { transport: await recorded() },
		});
		expect(withFile.code).toBe(0);
		expect(withFile.out).toBe(without.out);
		expect(withFile.err).toMatch(
			/^Since the check of 2026-12-12 12:00 UTC: the verdict was \w[\w ]* and is now Ready\.\n/,
		);
		expect(withFile.err).toContain("changed in another way");
		expect(without.err).toBe("");
	});

	it("names the rules that now pass and the ones that now fail", async () => {
		// A recorded project that needs changes, with a rule that fails and a rule that passes.
		const trendify = [
			"check",
			"https://github.com/FIXITPIXEL/Trendify",
			"--playable",
			"https://ramazancetinkaya.github.io/snake-game/",
			"--description",
			"A page that shows which topics are trending today.",
		];
		const transport = () =>
			loadFixtures([
				fixtureFolder("FIXITPIXEL__Trendify"),
				pagesFolder,
				imagesFolder,
				registriesFolder,
			]);
		const saved = JSON.parse(
			(
				await runWith([...trendify, "--json"], {
					deps: { transport: await transport() },
				})
			).out,
		) as Saved;
		const [pass, fail] = [
			saved.results.find((r) => r.status === "pass"),
			saved.results.find((r) => r.status === "fail"),
		];
		if (!pass || !fail)
			throw new Error("the recorded project has no pass or no fail");
		// The earlier report had the first failing and the second passing: the check now says the reverse.
		pass.status = "fail";
		fail.status = "pass";
		const { err, code, out } = await runWith(
			[...trendify, "--compare", "before.json", "--json"],
			{
				files: { "before.json": JSON.stringify(saved) },
				deps: { transport: await transport() },
			},
		);
		expect(code).toBe(1);
		expect(err).toContain(`1 rule now passes: ${pass.ruleId}`);
		expect(err).toContain(`1 rule now fails or warns: ${fail.ruleId}`);
		expect(() => JSON.parse(out)).not.toThrow();
	});

	it("keeps the report's JSON as it is, so a file written from it holds only the report", async () => {
		const earlier = await jsonReport();
		const withFile = await runWith(
			[...snakeArgs, "--compare", "b.json", "--json"],
			{
				files: { "b.json": earlier },
				deps: { transport: await recorded() },
			},
		);
		expect(withFile.out).toBe(earlier);
		expect(withFile.err).toContain("none of the");
	});

	describe("a file that cannot be used stops the check before anything is asked of a site", () => {
		const stopped = async (files: Record<string, string>, path = "b.json") => {
			const seen: string[] = [];
			const fetchStub = (async (url: unknown) => {
				seen.push(String(url));
				return new Response("{}");
			}) as typeof fetch;
			const result = await runWith([...snakeArgs, "--compare", path], {
				files,
				deps: { fetch: fetchStub },
			});
			expect(seen).toEqual([]);
			expect(result.code).toBe(4);
			expect(result.out).toBe("");
			return result.err;
		};

		it("a file that is not there", async () => {
			expect(await stopped({}, "nope.json")).toMatch(
				/^shipshape: the report nope\.json cannot be read: /,
			);
		});

		it("a file that is not JSON", async () => {
			expect(await stopped({ "b.json": "{ not json" })).toContain(
				"b.json is not JSON: it should be a report saved with --json",
			);
		});

		it("JSON that is no report, or one of another version", async () => {
			for (const text of ["[]", '{"schemaVersion":2}', "{}", "7"]) {
				expect(await stopped({ "b.json": text })).toContain(
					"b.json is not a shipshape report of this version",
				);
			}
		});

		it("a report whose results are not results", async () => {
			const saved = JSON.parse(await jsonReport()) as Saved;
			for (const broken of [
				{ ...saved, results: "none" },
				{ ...saved, results: [{ ruleId: "A", status: "great" }] },
				{ ...saved, results: [{ status: "pass" }] },
				{ ...saved, verdict: "fine" },
				{ ...saved, program: { results: 3 } },
			]) {
				expect(await stopped({ "b.json": JSON.stringify(broken) })).toContain(
					"b.json does not hold the results of a shipshape report",
				);
			}
		});

		it("a report of another project", async () => {
			const saved = JSON.parse(await jsonReport()) as Saved;
			saved.submission.codeUrl = "https://github.com/someone/else";
			expect(await stopped({ "b.json": JSON.stringify(saved) })).toContain(
				`b.json is a report of https://github.com/someone/else, not of ${snakeGame}`,
			);
		});
	});

	it("takes the same project written another way", async () => {
		const saved = JSON.parse(await jsonReport()) as Saved;
		saved.submission.codeUrl =
			"http://www.github.com/RamazanCetinkaya/Snake-Game.git/";
		const { code, err } = await runWith([...snakeArgs, "--compare", "b.json"], {
			files: { "b.json": JSON.stringify(saved) },
			deps: { transport: await recorded() },
		});
		expect(code).toBe(3);
		expect(err).toContain("Since the check of");
	});

	it("is for a check that has results: not with --fix-readme, not for batch, not with no path", async () => {
		const fix = await runWith([
			...snakeArgs,
			"--compare",
			"b.json",
			"--fix-readme",
		]);
		expect(fix.code).toBe(4);
		expect(fix.err).toContain("--compare compares a report");
		const batch = await runWith(["batch", "rows.csv", "--compare", "b.json"]);
		expect(batch.code).toBe(4);
		expect(batch.err).toContain("--compare is an option of the check command");
		const bare = await runWith([...snakeArgs, "--compare", " "]);
		expect(bare.code).toBe(4);
		expect(bare.err).toContain("--compare needs the path of a report");
	});

	it("is in the help", async () => {
		expect((await runWith(["check", "--help"])).out).toContain(
			"--compare <file.json>",
		);
	});
});
