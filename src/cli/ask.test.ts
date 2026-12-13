import { describe, expect, it } from "vitest";
import type { FixtureTransport } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { plain } from "../report/style.ts";
import { result } from "../report/test-report.ts";
import { parseReply, questionLines } from "./ask.ts";
import { runWith } from "./test-io.ts";

// The recorded project of the other CLI tests: its check leaves 15 questions open.
const snakeGame = "https://github.com/ramazancetinkaya/snake-game";
const askArgs = [
	"check",
	snakeGame,
	"--playable",
	"https://ramazancetinkaya.github.io/snake-game/",
	"--screenshot",
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png",
	"--description",
	"A browser game where you steer a snake around the board to eat food and grow longer.",
	"--ask",
];
const questionsOpen = 15;

const recorded = (): Promise<FixtureTransport> =>
	loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);

const yes = (count: number) => Array<string>(count).fill("y");

describe("parseReply", () => {
	it.each([
		["y", "yes"],
		["YES", "yes"],
		[" n ", "no"],
		["no", "no"],
		["u", "unsure"],
		["unsure", "unsure"],
		["a", "na"],
		["na", "na"],
		["s", "skip"],
		["Skip", "skip"],
		["q", "stop"],
		["quit", "stop"],
		["stop", "stop"],
	])("reads %j as %s", (line, reply) => {
		expect(parseReply(line)).toBe(reply);
	});

	it.each(["", "  ", "maybe", "yy", "1", "?"])(
		"reads %j as nothing",
		(line) => {
			expect(parseReply(line)).toBeUndefined();
		},
	);
});

describe("questionLines", () => {
	it("shows the rule, what was found, the evidence, the note and the question", () => {
		const lines = questionLines(
			result("SHOT-REPRESENTS", "review", {
				summary: "A picture was found.",
				evidence: [{ label: "The image", value: "layout.png" }],
			}),
			2,
			7,
			plain,
		).join("\n");
		expect(lines).toContain("2 of 7  SHOT-REPRESENTS  ");
		expect(lines).toContain("(required)");
		expect(lines).toContain("Found: A picture was found.");
		expect(lines).toContain("- The image: layout.png");
		expect(lines).toContain("Note: A logo, banner or stock image");
		expect(lines).toContain("Question: Does the image show the real project?");
	});

	it("leaves out what was found when the summary is itself the question", () => {
		const lines = questionLines(
			result("PLAY-WORKS", "review", {
				summary: "Does the main thing work?",
			}),
			1,
			1,
			plain,
		).join("\n");
		expect(lines).not.toMatch(/^ {2}Found:/m);
		expect(lines).toContain("Question: When you try it");
	});

	it("says a page could not be read, and still asks", () => {
		const lines = questionLines(
			result("PLAY-WORKS", "review", {
				summary: "The page was not read.",
				review: { kind: "unavailable", why: { reason: "browser-cors" } },
			}),
			1,
			1,
			plain,
		).join("\n");
		expect(lines).toContain("shipshape could not read this");
		expect(lines).toContain("open the link yourself");
		expect(lines).toContain("Question:");
	});

	it("makes text from the project safe for a terminal", () => {
		const lines = questionLines(
			result("PLAY-WORKS", "review", {
				summary: "Found \u001b[31mred\u001b[0m text.",
			}),
			1,
			1,
			plain,
		).join("\n");
		expect(lines).not.toContain("\u001b");
	});
});

describe("check --ask", () => {
	it("asks every open question on standard error, reports with the answers and exits with the new verdict", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: yes(questionsOpen),
		});
		expect(run.code).toBe(0);
		expect(run.err).toContain(`${questionsOpen} questions wait for an answer.`);
		expect(run.err).toContain(`1 of ${questionsOpen}  CODE-FULL`);
		expect(run.err).toContain(
			`${questionsOpen} of ${questionsOpen}  REPRO-MINIMAL`,
		);
		expect(run.err).toContain(
			`${questionsOpen} answered, 0 still waiting for an answer.`,
		);
		expect(run.out).toContain("Verdict: Ready");
		expect(run.out).not.toContain("Question:");
	});

	it("keeps the report on standard output free of the questions, so it can be redirected", async () => {
		const run = await runWith([...askArgs, "--json"], {
			deps: { transport: await recorded() },
			typed: yes(questionsOpen),
		});
		const report = JSON.parse(run.out);
		expect(report.verdict).toBe("ready");
		expect(
			report.results.filter((r: { answer?: string }) => r.answer),
		).toHaveLength(questionsOpen);
	});

	it("takes a no into the verdict", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: ["y", "y", "n", ...yes(questionsOpen)],
		});
		expect(run.code).toBe(1);
		expect(run.out).toContain("Verdict: Needs changes");
		expect(run.out).toContain("Answer: no");
	});

	it("leaves a skipped question open and goes on to the next", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: ["s", ...yes(questionsOpen)],
		});
		expect(run.err).toContain(
			`${questionsOpen - 1} answered, 1 still waiting for an answer.`,
		);
		expect(run.code).toBe(3);
		expect(run.out).toContain("CODE-FULL");
		expect(run.out).toContain("Needs a person (1)");
	});

	it("stops asking at q and leaves the rest open", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: ["y", "y", "q", ...yes(questionsOpen)],
		});
		expect(run.err).toContain(
			`2 answered, ${questionsOpen - 2} still waiting for an answer.`,
		);
		expect(run.err).not.toContain(`4 of ${questionsOpen}`);
		expect(run.code).toBe(3);
	});

	it("asks again when a line means nothing", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: ["maybe", "", "y", "q"],
		});
		expect(run.err.match(/Please type y, n, u, a, s or q: /g)).toHaveLength(2);
		expect(run.err).toContain(
			`1 answered, ${questionsOpen - 1} still waiting for an answer.`,
		);
	});

	it("reports with what it has when the input ends", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: [],
		});
		expect(run.err).toContain(
			`0 answered, ${questionsOpen} still waiting for an answer.`,
		);
		expect(run.err).not.toContain(`2 of ${questionsOpen}`);
		expect(run.code).toBe(3);
		expect(run.out).toContain("Verdict: Undecided");
	});

	it("says how to keep the answers when there is no answers file", async () => {
		const run = await runWith(askArgs, {
			deps: { transport: await recorded() },
			typed: ["y", "q"],
		});
		expect(run.err).toContain("These answers are not saved. Add --answers");
		expect(run.files).toEqual({});
	});

	it("saves the answers in the answers file, made if it is not there, in the order of the ids", async () => {
		const run = await runWith([...askArgs, "--answers", "answers.json"], {
			deps: { transport: await recorded() },
			typed: ["y", "n", "u", "q"],
		});
		expect(run.err).toContain("Your answers are saved in answers.json.");
		expect(run.files["answers.json"]).toBe(
			`${JSON.stringify(
				{ "CODE-FULL": "yes", "HIST-STORY": "no", "PLAY-PUBLIC": "unsure" },
				null,
				2,
			)}\n`,
		);
	});

	it("keeps the answers of the file and asks only what is left", async () => {
		const run = await runWith([...askArgs, "--answers", "answers.json"], {
			files: { "answers.json": '{ "CODE-FULL": "no", "HIST-STORY": "yes" }' },
			deps: { transport: await recorded() },
			typed: ["a", "q"],
		});
		expect(run.err).toContain(`${questionsOpen - 2} questions wait`);
		expect(run.err).not.toContain("CODE-FULL");
		expect(JSON.parse(run.files["answers.json"] as string)).toEqual({
			"CODE-FULL": "no",
			"HIST-STORY": "yes",
			"PLAY-PUBLIC": "na",
		});
	});

	it("does not touch the answers file when nothing was answered", async () => {
		const file = '{"CODE-FULL":"yes"}';
		const run = await runWith([...askArgs, "--answers", "answers.json"], {
			files: { "answers.json": file },
			deps: { transport: await recorded() },
			typed: ["s", "q"],
		});
		expect(run.files["answers.json"]).toBe(file);
		expect(run.err).not.toContain("saved");
	});

	it("says so, and asks nothing, when every question has an answer", async () => {
		const every = Object.fromEntries(
			[
				"CODE-FULL",
				"HIST-STORY",
				"PLAY-PUBLIC",
				"PLAY-NO-BUILD",
				"PLAY-NO-TECH",
				"PLAY-SETUP-TIME",
				"PLAY-WORKS",
				"SHOT-REPRESENTS",
				"DESC-MATCHES",
				"ELIG-NOT-PAID-WORK",
				"ELIG-NOT-SCHOOL",
				"ELIG-NOT-EXT-HACKATHON",
				"ELIG-ORIGINAL",
				"DUP-PREVIOUS",
				"REPRO-MINIMAL",
			].map((id) => [id, "yes"]),
		);
		const run = await runWith([...askArgs, "--answers", "answers.json"], {
			files: { "answers.json": JSON.stringify(every) },
			deps: { transport: await recorded() },
			typed: ["n"],
		});
		expect(run.err).toBe("No question is waiting for an answer.\n");
		expect(run.code).toBe(0);
	});

	it("still reports, and says so, when the answers cannot be saved", async () => {
		const run = await runWith([...askArgs, "--answers", "answers.json"], {
			deps: { transport: await recorded() },
			typed: ["y", "q"],
			failWrites: true,
		});
		expect(run.err).toContain(
			"shipshape: the answers could not be saved in answers.json: ",
		);
		expect(run.out).toContain("Verdict:");
	});

	describe("with a program whose rule asks a question", () => {
		// A pack of one required rule (synthetic): the recorded repository has no parts-list.csv but has
		// a README.md, which the rule's candidate asks about.
		const askingPack = JSON.stringify({
			id: "ask",
			name: "Ask",
			page: "https://example.com/rules",
			readOn: "2026-12-14",
			rules: [
				{
					id: "PROG-ASK-1",
					title: "A parts list",
					level: "required",
					appliesTo: "all",
					predicate: { kind: "filesPresent", globs: ["parts-list.csv"] },
					candidate: {
						predicate: { kind: "filesPresent", globs: ["README.md"] },
						asks: "Is README.md the parts list?",
					},
					fix: "Save the parts list as parts-list.csv.",
					says: "A parts list as a .csv file",
				},
			],
		});
		const withPack = [...askArgs, "--program-file", "pack.json"];
		const packFile = { "pack.json": askingPack };

		it("asks it after the questions of the universal rules, and the answer is in the verdict", async () => {
			const run = await runWith(withPack, {
				files: packFile,
				deps: { transport: await recorded() },
				typed: yes(questionsOpen + 1),
			});
			expect(run.err).toContain(`${questionsOpen + 1} questions wait`);
			expect(run.err).toContain(
				`${questionsOpen + 1} of ${questionsOpen + 1}  PROG-ASK-1  A parts list (required)`,
			);
			expect(run.err).toContain("Question: Is README.md the parts list?");
			expect(run.code).toBe(0);
			expect(run.out).toContain("Verdict: Ready");
		});

		it("takes a no into the verdict, keeps it in the answers file and says what was answered", async () => {
			const run = await runWith([...withPack, "--answers", "answers.json"], {
				files: packFile,
				deps: { transport: await recorded() },
				typed: [...yes(questionsOpen), "n"],
			});
			expect(run.code).toBe(1);
			expect(run.out).toContain("Verdict: Needs changes");
			expect(
				JSON.parse(run.files["answers.json"] as string)["PROG-ASK-1"],
			).toBe("no");
		});

		it("asks nothing it has an answer for, read from the answers file", async () => {
			const run = await runWith([...withPack, "--answers", "answers.json"], {
				files: { ...packFile, "answers.json": '{ "PROG-ASK-1": "yes" }' },
				deps: { transport: await recorded() },
				typed: ["q"],
			});
			expect(run.err).toContain(`${questionsOpen} questions wait`);
			expect(run.err).not.toContain("PROG-ASK-1");
		});

		it("does not take an answer for the rule of a pack that is not the one in use", async () => {
			const run = await runWith(
				[...askArgs, "--program-file", "pack.json", "--answers", "a.json"],
				{
					files: {
						"pack.json": askingPack
							.replace('"id":"ask"', '"id":"other"')
							.replace("PROG-ASK-1", "PROG-OTHER-1"),
						"a.json": '{ "PROG-ASK-1": "yes" }',
					},
					deps: { transport: await recorded() },
					typed: [],
				},
			);
			expect(run.code).toBe(4);
			expect(run.err).toContain(
				"'PROG-ASK-1' is not the id of a rule that takes an answer.",
			);
		});

		it("takes the answer to a rule of a pack shipshape has, and leaves it unused when the check has no program", async () => {
			const run = await runWith([...askArgs, "--answers", "answers.json"], {
				files: { "answers.json": '{ "PROG-FABRICATE-1": "yes" }' },
				deps: { transport: await recorded() },
				typed: ["y", "q"],
			});
			expect(run.code).toBe(3);
			expect(run.err).toContain(`${questionsOpen} questions wait`);
			expect(JSON.parse(run.files["answers.json"] as string)).toMatchObject({
				"PROG-FABRICATE-1": "yes",
				"CODE-FULL": "yes",
			});
		});
	});

	it("is refused with a starting README, and for the other commands", async () => {
		const fix = await runWith([...askArgs, "--fix-readme"]);
		expect(fix.code).toBe(4);
		expect(fix.err).toContain("--ask is for the questions of a report");
		const batch = await runWith(["batch", "rows.csv", "--ask"]);
		expect(batch.code).toBe(4);
		expect(batch.err).toContain("--ask is an option of the check command.");
	});
});
