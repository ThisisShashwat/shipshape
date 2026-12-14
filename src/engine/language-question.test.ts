// The universal rules that look for English words, on a README that is not in English: the recorded
// repository of this project with its README replaced by a synthetic Polish one (written for the test).
import { beforeAll, describe, expect, it } from "vitest";
import { summariseReadme } from "../analyse/readme.ts";
import { rules } from "../catalogue/index.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { Facts } from "../model/facts.ts";
import type { Submission } from "../model/submission.ts";
import { gather } from "./gather.ts";
import { buildReport } from "./report.ts";
import type { Answers } from "./run.ts";

const submission: Submission = {
	codeUrl: "https://github.com/ThisisShashwat/shipshape",
	playableUrl: "https://thisisshashwat.github.io/shipshape/",
	screenshotUrl:
		"https://raw.githubusercontent.com/ThisisShashwat/shipshape/main/docs/screenshot.png",
	description:
		"Checks whether a project is ready to ship to a Hack Club YSWS program, and says exactly what to fix.",
};

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-14T12:00:00Z"),
};

/** The questions the person already answered, so that only the ones under test are open. */
const answered: Answers = Object.fromEntries(
	rules
		.filter((rule) => rule.mode === "assisted")
		.map((rule) => [rule.id, "yes"]),
);

const polish = `# Projekt\n\n${"To narzędzie pomaga w organizowaniu zadań domowych i szkolnych. ".repeat(14)}\n\n## Okablowanie\n\nPołącz kable.\n`;
const english =
	"# Planner\n\nA small tool that sorts the chores of a house by who has the most free time this week.\n";

const asks = (title: string) =>
	`Reading the README yourself, does the project meet this rule: "${title}"?`;

describe("a rule that looks for English words, on a README in another language", () => {
	let facts: Facts;

	beforeAll(async () => {
		const transport = await loadFixtures([
			fixtureFolder("ThisisShashwat__shipshape"),
			pagesFolder,
			imagesFolder,
			registriesFolder,
		]);
		facts = await gather(submission, transport, options);
	});

	const reportOn = (markdown: string, answers: Answers = {}) => {
		if (!facts.readme?.ok) throw new Error("no readme");
		const value = {
			...facts.readme.value,
			text: markdown,
			summary: summariseReadme(markdown),
		};
		return buildReport(
			{ ...facts, readme: { ...facts.readme, value } },
			{ ...answered, ...answers },
			options,
		);
	};
	const resultOf = (report: ReturnType<typeof reportOn>, id: string) =>
		report.results.find((result) => result.ruleId === id);

	it("is a question made from the rule's title, not a rule that could not be read", () => {
		const setup = resultOf(reportOn(polish), "README-SETUP");
		expect(setup?.status).toBe("review");
		expect(setup?.review).toEqual({ kind: "question" });
		expect(setup?.asks).toBe(
			asks("The README explains how to set the project up"),
		);
		expect(setup?.summary).toContain("does not look like it is in English");
		expect(setup?.summary).toContain("Please read the README and decide");
		expect(setup?.fix).toContain("install");
		expect(setup?.evidence.map((item) => item.label)).toContain(
			"Language of the README",
		);
	});

	it("is asked of each rule that looks for English words, and a required one keeps the verdict open", () => {
		const report = reportOn(polish);
		for (const id of ["README-SETUP", "README-RUN", "README-TECH"]) {
			expect(resultOf(report, id)?.review, id).toEqual({ kind: "question" });
		}
		expect(report.verdict).toBe("undecided");
		// README-TECH is only recommended, so it asks and does not hold the verdict
		expect(report.open).toEqual([
			{ kind: "question", ruleIds: ["README-SETUP", "README-RUN"] },
		]);
		expect(report.notChecked).toEqual([]);
	});

	it("yes meets the rule and keeps the question, so the answer can be changed", () => {
		const report = reportOn(polish, {
			"README-SETUP": "yes",
			"README-RUN": "yes",
		});
		const setup = resultOf(report, "README-SETUP");
		expect(setup?.status).toBe("pass");
		expect(setup?.answer).toBe("yes");
		expect(setup?.asks).toBe(
			asks("The README explains how to set the project up"),
		);
		expect(setup?.fix).toBeUndefined();
		expect(report.open).toEqual([]);
		expect(report.verdict).toBe("ready");
	});

	it("no fails a required rule with its fix, and the verdict is needs-changes", () => {
		const report = reportOn(polish, { "README-SETUP": "no" });
		const setup = resultOf(report, "README-SETUP");
		expect(setup?.status).toBe("fail");
		expect(setup?.fix).toContain("install");
		expect(report.verdict).toBe("needs-changes");
	});

	it("no only warns for a recommended rule, which never blocks", () => {
		const report = reportOn(polish, {
			"README-SETUP": "yes",
			"README-RUN": "yes",
			"README-TECH": "no",
		});
		expect(resultOf(report, "README-TECH")?.status).toBe("warn");
		expect(report.verdict).toBe("ready");
	});

	it("not sure leaves it open with the fix kept, and does not apply takes it out", () => {
		const unsure = resultOf(
			reportOn(polish, { "README-SETUP": "unsure" }),
			"README-SETUP",
		);
		expect(unsure?.status).toBe("review");
		expect(unsure?.answer).toBe("unsure");
		expect(unsure?.fix).toContain("install");
		expect(
			resultOf(reportOn(polish, { "README-SETUP": "na" }), "README-SETUP")
				?.status,
		).toBe("na");
	});

	it("is no question for a README in English: the data decides, and an answer is ignored", () => {
		const report = reportOn(english, { "README-SETUP": "yes" });
		const setup = resultOf(report, "README-SETUP");
		// the words it looks for are not there, in a README it can read: the data decided
		expect(["fail", "warn"]).toContain(setup?.status);
		expect(setup?.asks).toBeUndefined();
		expect(setup?.answer).toBeUndefined();
	});

	it("is no question for a rule that does not read English words, whatever the language", () => {
		const report = reportOn(polish, { "README-PRESENT": "no" });
		const present = resultOf(report, "README-PRESENT");
		expect(present?.status).toBe("pass");
		expect(present?.asks).toBeUndefined();
		expect(present?.answer).toBeUndefined();
	});
});

describe("the automated rules that look for English words in the README", () => {
	it("are the ones the catalogue flags, which the answers file takes an answer for", () => {
		const flagged = rules.filter((rule) => rule.readsEnglish);
		expect(flagged.map((rule) => rule.id).sort()).toEqual([
			"GAME-HOWTO",
			"MOB-SIDELOAD-STEPS",
			"README-RUN",
			"README-SETUP",
			"README-TECH",
			"README-WHAT",
		]);
		for (const rule of flagged) expect(rule.mode, rule.id).toBe("automated");
	});
});
