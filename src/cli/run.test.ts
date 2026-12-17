import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { FixtureTransport } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { repoUrl } from "../fetch/github-urls.ts";
import { actionInputs } from "./action-command.ts";
import { runWith } from "./test-io.ts";
import { versionLine } from "./version.ts";

// The Code URLs below name recorded public repositories and the Playable URLs recorded pages: the
// transport answers from the fixtures, so no test touches the network.
async function recorded(slug: string) {
	return loadFixtures([
		fixtureFolder(slug),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
}

const screenshot =
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png";
const livePage = "https://ramazancetinkaya.github.io/snake-game/";
const snakeGame = "https://github.com/ramazancetinkaya/snake-game";
const snakeDescription =
	"A browser game where you steer a snake around the board to eat food and grow longer.";

const assisted = rules.filter((rule) => rule.mode === "assisted");
const answersFile = (overrides: Record<string, string> = {}) =>
	JSON.stringify({
		...Object.fromEntries(assisted.map((rule) => [rule.id, "yes"])),
		...overrides,
	});

const snakeArgs = [
	"check",
	snakeGame,
	"--playable",
	livePage,
	"--screenshot",
	screenshot,
	"--description",
	snakeDescription,
];

describe("run: help and version", () => {
	it("prints the version and exits 0", async () => {
		const result = await runWith(["--version"]);
		expect(result).toMatchObject({
			code: 0,
			out: `${versionLine()}\n`,
			err: "",
		});
		expect(result.out).toMatch(/^shipshape \d+\.\d+\.\d+\n$/);
	});

	it("prints the help and exits 0, naming every option, the exit codes and the token variable", async () => {
		const { code, out, err } = await runWith(["--help"]);
		expect(code).toBe(0);
		expect(err).toBe("");
		for (const option of [
			"--playable",
			"--screenshot",
			"--description",
			"--type",
			"--previous",
			"--answers",
			"--program",
			"shipshape programs",
			"shipshape action",
			"INPUT_FAIL_ON",
			"--json",
			"--md",
			"--comment",
			"--no-color",
			"--out",
			"--resume",
			"shipshape batch <file.csv>",
			"Options of batch",
			"Exit codes of batch",
		]) {
			expect(out, option).toContain(option);
		}
		expect(out).toContain(
			"0 ready   1 needs changes   2 not eligible   3 undecided",
		);
		expect(out).toContain("GITHUB_TOKEN");
		expect(out).toContain("web-app, game-web");
		expect(out.replace(/Hack Club/g, "")).not.toMatch(/hack\s*club/i);
	});

	it("names every environment variable the action command reads", async () => {
		const { out } = await runWith(["--help"]);
		for (const name of Object.values(actionInputs)) {
			expect(out, name).toContain(name);
		}
	});

	it("shows the help for a command too", async () => {
		expect((await runWith(["check", "--help"])).out).toContain(
			"Options of check",
		);
	});
});

describe("run: mistakes in the command give exit 4 and a sentence on stderr", () => {
	it.each([
		[[], /Say what to do/],
		[["ship", "x.csv"], /'ship' is not a command/],
		[["check"], /needs the Code URL/],
		[["check", "u", "--colour"], /Unknown option '--colour'/],
		[
			["check", "u", "--type", "spaceship"],
			/'spaceship' is not a project type/,
		],
		[["check", "u", "--previous", "soon"], /--previous takes a date/],
		[
			["check", "u", "--json", "--md"],
			/Choose one of --json, --md, --comment and --fix-readme/,
		],
		[
			["rules", "--playable", "x"],
			/--playable is an option of the check command/,
		],
	])("%j", async (argv, message) => {
		const result = await runWith(argv);
		expect(result.code).toBe(4);
		expect(result.out).toBe("");
		expect(result.err).toMatch(message);
		expect(result.err).toMatch(/^shipshape: /);
		expect(result.err).toContain("Run shipshape --help for how to use it.");
	});

	it("makes no request for a command that is wrong", async () => {
		const seen: string[] = [];
		const fetchStub = (async (url: unknown) => {
			seen.push(String(url));
			return new Response("{}");
		}) as typeof fetch;
		await runWith(["check", "u", "--type", "nonsense"], {
			deps: { fetch: fetchStub },
		});
		expect(seen).toEqual([]);
	});
});

describe("run: rules", () => {
	it("lists the rules readably", async () => {
		const { code, out, err } = await runWith(["rules"]);
		expect(code).toBe(0);
		expect(err).toBe("");
		expect(out).toContain("Code URL");
		expect(out).toContain("README-SETUP");
		expect(out).toContain(`${rules.length} rules.`);
	});

	it("lists the rules as JSON, every one of them", async () => {
		const { code, out } = await runWith(["rules", "--json"]);
		expect(code).toBe(0);
		const parsed = JSON.parse(out);
		expect(parsed.schemaVersion).toBe(1);
		expect(parsed.rules).toHaveLength(rules.length);
	});

	it("uses colour only for a person at a terminal who has not turned it off", async () => {
		const esc = String.fromCharCode(0x1b);
		expect((await runWith(["rules"], { color: true })).out).toContain(
			`${esc}[`,
		);
		expect((await runWith(["rules"], { color: false })).out).not.toContain(esc);
		expect(
			(await runWith(["rules", "--no-color"], { color: true })).out,
		).not.toContain(esc);
		expect(
			(await runWith(["rules"], { color: true, env: { NO_COLOR: "1" } })).out,
		).not.toContain(esc);
		expect(
			(await runWith(["rules"], { color: true, env: { NO_COLOR: "" } })).out,
		).toContain(esc);
		expect(
			(await runWith(["rules", "--json"], { color: true })).out,
		).not.toContain(esc);
	});
});

describe("run: check on recorded repositories, one for each verdict", () => {
	it("ready: exit 0, with the answers read from a file", async () => {
		const { code, out, err } = await runWith(
			[...snakeArgs, "--answers", "answers.json"],
			{
				files: { "answers.json": answersFile() },
				deps: { transport: await recorded("ramazancetinkaya__snake-game") },
			},
		);
		expect(err).toBe("");
		expect(code).toBe(0);
		expect(out).toContain("Verdict: Ready");
		expect(out).toContain("Passed (");
	});

	it("needs changes: exit 1", async () => {
		const { code, out } = await runWith(
			[
				"check",
				"https://github.com/FIXITPIXEL/Trendify",
				"--playable",
				livePage,
				"--screenshot",
				screenshot,
				"--description",
				"A page that shows which topics are trending today.",
			],
			{ deps: { transport: await recorded("FIXITPIXEL__Trendify") } },
		);
		expect(code).toBe(1);
		expect(out).toContain("Verdict: Needs changes");
		expect(out).toContain("Failed (3)");
		expect(out).toContain("README-NOT-TEMPLATE");
	});

	it("--fix-readme prints only a starting README for what failed, with the Playable URL in it, and exits with the verdict's code", async () => {
		const { code, out, err } = await runWith(
			[
				"check",
				"https://github.com/FIXITPIXEL/Trendify",
				"--playable",
				livePage,
				"--description",
				"A page that shows which topics are trending today.",
				"--fix-readme",
			],
			{ deps: { transport: await recorded("FIXITPIXEL__Trendify") } },
		);
		expect(code).toBe(1);
		expect(err).toBe("");
		expect(out.startsWith("<!-- A starting point from shipshape")).toBe(true);
		expect(out).toContain("# Trendify");
		expect(out).toContain("## Setup");
		expect(out).not.toContain("Verdict");
	});

	it("--fix-readme gives a hardware project only a table for its bill of materials when its README is fine", async () => {
		const { out, err } = await runWith(
			["check", "https://github.com/draarivpatel-ui/hackpad", "--fix-readme"],
			{ deps: { transport: await recorded("draarivpatel-ui__hackpad") } },
		);
		expect(err).toBe("");
		expect(out).toContain("## Bill of materials");
		expect(out).not.toContain("## Setup");
	});

	it("--fix-readme says on stderr, and prints nothing, when no README rule failed or warned", async () => {
		// A repository GitHub does not show: every README rule is left to a person, none failed.
		const transport = FixtureTransport.fromRecordings([
			{ url: repoUrl("o", "r"), status: 404, headers: {}, body: "{}" },
		]);
		const { out, err } = await runWith(
			["check", "https://github.com/o/r", "--fix-readme"],
			{ deps: { transport } },
		);
		expect(out).toBe("");
		expect(err).toContain("no README rule failed or warned");
	});

	it("--fix-readme is one of the forms of the output, and of the check command alone", async () => {
		expect(
			(await runWith(["check", "u", "--fix-readme", "--json"])).err,
		).toMatch(/Choose one of --json, --md, --comment and --fix-readme/);
		expect(
			(await runWith(["batch", "rows.csv", "--fix-readme"])).err,
		).toContain("--fix-readme is an option of the check command.");
	});

	it("not eligible: exit 2", async () => {
		const { code, out } = await runWith(
			[
				...snakeArgs.slice(0, -1),
				"A snake game, remade from my Scratch project at https://scratch.mit.edu/projects/1/",
				"--answers",
				"answers.json",
			],
			{
				files: { "answers.json": answersFile() },
				deps: { transport: await recorded("ramazancetinkaya__snake-game") },
			},
		);
		expect(code).toBe(2);
		expect(out).toContain("Verdict: Not eligible");
		expect(out).toContain("ELIG-FORMAT");
	});

	it("not eligible by a person's answer: exit 2", async () => {
		const { code, out } = await runWith(
			[...snakeArgs, "--answers", "answers.json"],
			{
				files: { "answers.json": answersFile({ "ELIG-ORIGINAL": "no" }) },
				deps: { transport: await recorded("ramazancetinkaya__snake-game") },
			},
		);
		expect(code).toBe(2);
		expect(out).toContain("ELIG-ORIGINAL");
	});

	it("undecided: exit 3, and the questions are listed", async () => {
		const { code, out } = await runWith(
			[
				"check",
				"https://github.com/pod4g/hiper",
				"--playable",
				"https://www.npmjs.com/package/hiper",
				"--screenshot",
				screenshot,
				"--description",
				"A command-line tool that measures how fast a web server answers.",
			],
			{ deps: { transport: await recorded("pod4g__hiper") } },
		);
		expect(code).toBe(3);
		expect(out).toContain("Verdict: Undecided");
		expect(out).toContain("Needs a person (");
		expect(out).toContain("Could not be read (1)");
	});

	it("exits 3 for a project whose questions nobody answered", async () => {
		const transport = await recorded("ramazancetinkaya__snake-game");
		const without = await runWith(snakeArgs, { deps: { transport } });
		expect(without.code).toBe(3);
	});
});

describe("run: the forms of the output", () => {
	const argv = [...snakeArgs, "--answers", "answers.json"];
	const files = { "answers.json": answersFile() };

	it("--json prints the report, which says what was given", async () => {
		const { code, out } = await runWith([...argv, "--json"], {
			files,
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(code).toBe(0);
		const report = JSON.parse(out);
		expect(report).toMatchObject({
			schemaVersion: 1,
			verdict: "ready",
			generatedAt: "2026-12-12T12:00:00.000Z",
			submission: { codeUrl: snakeGame, playableUrl: livePage },
		});
	});

	it("--md prints the full report and then the review comment", async () => {
		const { out } = await runWith([...argv, "--md"], {
			files,
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(out.startsWith("# shipshape report\n")).toBe(true);
		const at = out.indexOf("\n## Review comment to paste\n\n");
		expect(at).toBeGreaterThan(0);
		expect(out.slice(at)).toContain("Thanks for submitting your project!");
	});

	it("--comment prints only the review comment", async () => {
		const { out } = await runWith([...argv, "--comment"], {
			files,
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(out.startsWith("Thanks for submitting your project!")).toBe(true);
		expect(out).not.toContain("# shipshape report");
	});

	it("never colours JSON, Markdown or the comment, even at a terminal", async () => {
		const esc = String.fromCharCode(0x1b);
		for (const flag of ["--json", "--md", "--comment"]) {
			const { out } = await runWith([...argv, flag], {
				files,
				color: true,
				deps: { transport: await recorded("ramazancetinkaya__snake-game") },
			});
			expect(out, flag).not.toContain(esc);
		}
	});

	it("colours the readable report at a terminal, and not with --no-color or NO_COLOR", async () => {
		const esc = String.fromCharCode(0x1b);
		const colored = await runWith(argv, {
			files,
			color: true,
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(colored.out).toContain(`${esc}[`);
		const off = await runWith([...argv, "--no-color"], {
			files,
			color: true,
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(off.out).not.toContain(esc);
		const env = await runWith(argv, {
			files,
			color: true,
			env: { NO_COLOR: "yes" },
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(env.out).not.toContain(esc);
		expect(env.out).toBe(off.out);
	});
});

describe("run: the options reach the report", () => {
	it("--type overrides the detected types", async () => {
		const { out } = await runWith(
			[...snakeArgs, "--type", "library,cli", "--json"],
			{
				deps: { transport: await recorded("ramazancetinkaya__snake-game") },
			},
		);
		expect(JSON.parse(out).types).toMatchObject({
			chosen: ["library", "cli"],
			overridden: true,
		});
	});

	it("--previous gives the update rules something to ask, and shows what changed since that day", async () => {
		const hiperArgs = [
			"check",
			"https://github.com/pod4g/hiper",
			"--playable",
			"https://www.npmjs.com/package/hiper",
			"--description",
			"A command-line tool that measures how fast a web server answers.",
		];
		const run = async (more: string[]) =>
			JSON.parse(
				(
					await runWith([...hiperArgs, ...more, "--json"], {
						deps: { transport: await recorded("pod4g__hiper") },
					})
				).out,
			) as {
				submission: { previousSubmissionDate?: string };
				results: { ruleId: string; status: string; summary: string }[];
			};
		const update = (report: Awaited<ReturnType<typeof run>>) =>
			report.results.find((r) => r.ruleId === "DUP-UPDATE-NEW-WORK");
		expect(update(await run([]))?.status).toBe("na");
		const withDate = await run(["--previous", "2019-11-05"]);
		expect(withDate.submission.previousSubmissionDate).toBe("2019-11-05");
		expect(update(withDate)?.status).toBe("review");
		// The one commit after that day is the merge of a pull request, and GitHub lists no file as changed.
		expect(update(withDate)?.summary).toContain(
			"Since then: 1 commit, with no files listed as changed.",
		);
	});

	it("a missing field is reported by the rules, not refused by the command", async () => {
		const { code, out } = await runWith(["check", snakeGame, "--json"], {
			deps: { transport: await recorded("ramazancetinkaya__snake-game") },
		});
		expect(code).toBe(1);
		const report = JSON.parse(out);
		const field = (id: string) =>
			report.results.find((r: { ruleId: string }) => r.ruleId === id)?.status;
		expect(field("FIELD-CODE-URL")).toBe("pass");
		expect(field("FIELD-PLAY-URL")).toBe("fail");
	});
});

describe("run: the answers file", () => {
	const transport = () => recorded("ramazancetinkaya__snake-game");

	it("is named when it cannot be read, with exit 4 and nothing on stdout", async () => {
		const result = await runWith([...snakeArgs, "--answers", "nope.json"], {
			deps: { transport: await transport() },
		});
		expect(result.code).toBe(4);
		expect(result.out).toBe("");
		expect(result.err).toMatch(
			/^shipshape: the answers file nope\.json cannot be read: /,
		);
	});

	it("is named when it is not JSON, or names a rule that takes no answer", async () => {
		const bad = await runWith([...snakeArgs, "--answers", "a.json"], {
			files: { "a.json": "{ yes }" },
			deps: { transport: await transport() },
		});
		expect(bad.code).toBe(4);
		expect(bad.err).toContain("a.json: the answers file is not valid JSON.");
		const wrongId = await runWith([...snakeArgs, "--answers", "a.json"], {
			files: { "a.json": '{"CODE-FUL": "yes"}' },
			deps: { transport: await transport() },
		});
		expect(wrongId.code).toBe(4);
		expect(wrongId.err).toContain(
			"'CODE-FUL' is not the id of a rule that takes an answer.",
		);
	});

	it("is read before anything is fetched", async () => {
		const seen: string[] = [];
		const fetchStub = (async (url: unknown) => {
			seen.push(String(url));
			return new Response("{}");
		}) as typeof fetch;
		await runWith([...snakeArgs, "--answers", "nope.json"], {
			deps: { fetch: fetchStub },
		});
		expect(seen).toEqual([]);
	});
});

// What the real Node transport sends, and where: `fetch` is replaced by a stub that records every
// request and answers 404, so the transport that `run` builds is the one the real program uses.
describe("run: what is sent over the network", () => {
	type Seen = { url: string; headers: Record<string, string> };

	function stub(answer: (url: string) => Response) {
		const seen: Seen[] = [];
		const fetchStub = (async (url: unknown, init?: RequestInit) => {
			seen.push({
				url: String(url),
				headers: { ...(init?.headers as Record<string, string>) },
			});
			return answer(String(url));
		}) as typeof fetch;
		return { seen, fetch: fetchStub };
	}

	const notFound = () =>
		new Response(JSON.stringify({ message: "Not Found" }), {
			status: 404,
			headers: { "content-type": "application/json" },
		});

	const args = [
		"check",
		"https://github.com/someone/project",
		"--playable",
		"https://app.example.test/",
	];

	it("sends the token from GITHUB_TOKEN to api.github.com and to no other host", async () => {
		const { seen, fetch } = stub(notFound);
		const result = await runWith(args, {
			env: { GITHUB_TOKEN: "ghp_secret_value" },
			deps: { fetch },
		});
		const withToken = seen.filter((request) => request.headers.authorization);
		expect(withToken.length).toBeGreaterThan(0);
		for (const request of withToken) {
			expect(new URL(request.url).hostname).toBe("api.github.com");
			expect(request.headers.authorization).toBe("Bearer ghp_secret_value");
		}
		expect(
			seen.some((r) => new URL(r.url).hostname === "app.example.test"),
		).toBe(true);
		expect(`${result.out}${result.err}`).not.toContain("ghp_secret_value");
	});

	it("never prints the token, in any form of the output", async () => {
		for (const flag of ["--json", "--md", "--comment"]) {
			const { fetch } = stub(notFound);
			const result = await runWith([...args, flag], {
				env: { GITHUB_TOKEN: "ghp_secret_value" },
				deps: { fetch },
			});
			expect(`${result.out}${result.err}`, flag).not.toContain(
				"ghp_secret_value",
			);
		}
	});

	it("sends no token when the variable is empty or only spaces", async () => {
		for (const value of ["", "   ", undefined]) {
			const { seen, fetch } = stub(notFound);
			await runWith(args, { env: { GITHUB_TOKEN: value }, deps: { fetch } });
			expect(seen.length).toBeGreaterThan(0);
			expect(seen.some((r) => r.headers.authorization)).toBe(false);
		}
	});

	it("says in the report whether a token was used, never the token", async () => {
		const { fetch } = stub(notFound);
		const { out } = await runWith([...args, "--json"], {
			env: { GITHUB_TOKEN: "ghp_secret_value" },
			deps: { fetch },
		});
		expect(JSON.stringify(JSON.parse(out))).not.toContain("ghp_");
	});

	it("does not follow a redirect from a submission's link into the reader's own network", async () => {
		const { seen, fetch } = stub((url) =>
			url === "https://app.example.test/"
				? new Response(null, {
						status: 302,
						headers: { location: "http://localhost:8080/admin" },
					})
				: notFound(),
		);
		const { code } = await runWith(args, { deps: { fetch } });
		expect(code).not.toBe(4);
		expect(seen.some((r) => r.url === "https://app.example.test/")).toBe(true);
		expect(
			seen.map((r) => r.url).filter((url) => url.includes("localhost")),
		).toEqual([]);
	});

	it("does not follow a redirect to a private address either", async () => {
		const { seen, fetch } = stub((url) =>
			url === "https://app.example.test/"
				? new Response(null, {
						status: 301,
						headers: { location: "http://192.168.1.1/router" },
					})
				: notFound(),
		);
		await runWith(args, { deps: { fetch } });
		expect(
			seen.map((r) => r.url).filter((url) => url.includes("192.168")),
		).toEqual([]);
	});

	it("asks no address that is local or private in the first place", async () => {
		const { seen, fetch } = stub(notFound);
		await runWith(
			[
				"check",
				"https://github.com/someone/project",
				"--playable",
				"http://localhost:3000/",
			],
			{ deps: { fetch } },
		);
		expect(
			seen.map((r) => r.url).filter((url) => url.includes("localhost")),
		).toEqual([]);
	});

	it("asks for a repository that is not there, and says so in the report: exit 1, not 4", async () => {
		const { fetch } = stub(notFound);
		const { code, out } = await runWith([...args, "--json"], {
			deps: { fetch },
		});
		expect(code).toBe(1);
		const report = JSON.parse(out);
		const result = report.results.find(
			(r: { ruleId: string }) => r.ruleId === "CODE-PUBLIC",
		);
		expect(result.status).toBe("fail");
	});
});

describe("run: when the check could not run", () => {
	const args = [
		"check",
		"https://github.com/someone/project",
		"--playable",
		"https://app.example.test/",
	];
	const limited = () =>
		new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
			status: 403,
			headers: {
				"content-type": "application/json",
				"x-ratelimit-limit": "60",
				"x-ratelimit-remaining": "0",
				"x-ratelimit-reset": String(Date.parse("2026-12-12T13:00:00Z") / 1000),
			},
		});

	it("exits 4 and says the limit is used up, and how to raise it, when there is no token", async () => {
		const fetchStub = (async () => limited()) as typeof fetch;
		const { code, out, err } = await runWith(args, {
			deps: { fetch: fetchStub },
		});
		expect(code).toBe(4);
		expect(out).toBe("");
		expect(err).toContain(
			"shipshape: the check could not run: the repository could not be read:",
		);
		expect(err).toContain(
			"GitHub's request limit is used up until 2026-12-12 13:00 UTC",
		);
		expect(err).toContain("GITHUB_TOKEN");
	});

	it("does not tell a person who has a token to get one", async () => {
		const fetchStub = (async () => limited()) as typeof fetch;
		const { code, err } = await runWith(args, {
			env: { GITHUB_TOKEN: "ghp_x" },
			deps: { fetch: fetchStub },
		});
		expect(code).toBe(4);
		expect(err).toContain("request limit is used up");
		expect(err).not.toContain("Put a GitHub token");
	});

	it("exits 4 when there is no network", async () => {
		const fetchStub = (async () => {
			throw new TypeError("fetch failed");
		}) as typeof fetch;
		const { code, out, err } = await runWith(args, {
			deps: { fetch: fetchStub },
		});
		expect(code).toBe(4);
		expect(out).toBe("");
		expect(err).toContain(
			"the check could not run: the repository could not be read: the request failed",
		);
	});

	it("exits 4 and says what went wrong when something unforeseen breaks", async () => {
		const { code, out, err } = await runWith(args, {
			deps: {
				now: () => {
					throw new Error("the clock broke");
				},
			},
		});
		expect(code).toBe(4);
		expect(out).toBe("");
		expect(err).toContain(
			"something went wrong that should not have: the clock broke",
		);
		expect(err).toContain("Please report it");
	});
});
