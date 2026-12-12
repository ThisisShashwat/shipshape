import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { checkSubmission } from "../engine/check.ts";
import type { Answers } from "../engine/run.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { Verdict } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { reviewComment } from "../report/comment.ts";
import { toJson } from "../report/json.ts";
import { toMarkdown } from "../report/markdown.ts";

// The submissions are made up (what a maker might have typed); what they point at is a recorded
// public repository, a recorded page and a recorded image. The answers are made up too: they stand
// for a person who looked at each question. The point of the tests is the writers, not the projects.

const screenshotUrl =
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png";
const livePage = "https://ramazancetinkaya.github.io/snake-game/";

const snakeGame: Submission = {
	codeUrl: "https://github.com/ramazancetinkaya/snake-game",
	playableUrl: livePage,
	screenshotUrl,
	description:
		"A browser game where you steer a snake around the board to eat food and grow longer.",
};

const assistedIds = rules
	.filter((rule) => rule.mode === "assisted")
	.map((rule) => rule.id);
const yesToAll: Answers = Object.fromEntries(
	assistedIds.map((id) => [id, "yes"]),
);

type Case = {
	name: string;
	verdict: Verdict;
	slug: string;
	submission: Submission;
	answers: Answers;
};

const cases: Case[] = [
	{
		name: "ready",
		verdict: "ready",
		slug: "ramazancetinkaya__snake-game",
		submission: snakeGame,
		answers: yesToAll,
	},
	{
		// The repository's README is the unchanged Create React App text.
		name: "needs-changes",
		verdict: "needs-changes",
		slug: "FIXITPIXEL__Trendify",
		submission: {
			...snakeGame,
			codeUrl: "https://github.com/FIXITPIXEL/Trendify",
			description: "A page that shows which topics are trending today.",
		},
		answers: {},
	},
	{
		// A Scratch link in the description is the block-coding format the guidelines do not accept.
		name: "not-eligible",
		verdict: "not-eligible",
		slug: "ramazancetinkaya__snake-game",
		submission: {
			...snakeGame,
			description:
				"A snake game, remade from my Scratch project at https://scratch.mit.edu/projects/1/",
		},
		answers: yesToAll,
	},
	{
		name: "undecided",
		verdict: "undecided",
		slug: "pod4g__hiper",
		submission: {
			codeUrl: "https://github.com/pod4g/hiper",
			playableUrl: "https://www.npmjs.com/package/hiper",
			screenshotUrl,
			description:
				"A command-line tool that measures how fast a web server answers.",
		},
		answers: {},
	},
];

async function reportFor({ slug, submission, answers }: Case): Promise<Report> {
	const transport = await loadFixtures([
		fixtureFolder(slug),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
	const { report } = await checkSubmission(submission, transport, {
		toolVersion: "0.0.0-test",
		now: () => new Date("2026-12-12T12:00:00Z"),
		answers,
	});
	expect(transport.unrecorded).toEqual([]);
	return report;
}

const reports = new Map<string, Report>(
	await Promise.all(
		cases.map(async (item) => [item.name, await reportFor(item)] as const),
	),
);

describe.each(cases)(
	"the writers on the recorded $slug ($name)",
	({ name, verdict }) => {
		const report = reports.get(name) as Report;

		it("gets the verdict this case is for", () => {
			expect(report.verdict).toBe(verdict);
		});

		it("writes the full Markdown report: the stored snapshot", async () => {
			await expect(toMarkdown(report)).toMatchFileSnapshot(
				`__snapshots__/report-${name}.md`,
			);
		});

		it("writes the review comment: the stored snapshot", async () => {
			await expect(reviewComment(report)).toMatchFileSnapshot(
				`__snapshots__/comment-${name}.md`,
			);
		});

		it("names every result that is not 'not applicable' in the full report, so nothing is skipped", () => {
			const markdown = toMarkdown(report);
			for (const result of report.results) {
				expect(markdown).toContain(`\`${result.ruleId}\``);
			}
		});

		it("writes the same report as JSON that it was built from", () => {
			expect(JSON.parse(toJson(report))).toEqual(report);
		});
	},
);
