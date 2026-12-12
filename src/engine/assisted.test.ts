// The assisted rules and the not-eligible verdict, end to end on recorded repositories: every
// question that comes up carries evidence and is settled by each kind of answer, and each of the
// ways to a "not eligible" verdict in section 15 of docs/ship-requirements.md can be reached.
// The per-rule conditions that make a check ask are tested next to each check.
import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { loadChecks } from "../checks/registry.ts";
import { fixtureFolder, loadFixtures } from "../fetch/fixture-disk.ts";
import type { Facts } from "../model/facts.ts";
import type { Answer } from "../model/outcome.ts";
import { projectTypes } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import { runBatch } from "./batch.ts";
import { checkSubmission } from "./check.ts";
import { buildReport } from "./report.ts";

const checks = await loadChecks(projectTypes);
const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};
const slugs = [
	"Durburz__interphase",
	"draarivpatel-ui__hackpad",
	"pod4g__hiper",
	"ramazancetinkaya__snake-game",
];
const codeUrl = (slug: string) =>
	`https://github.com/${slug.replace("__", "/")}`;

async function factsOf(slug: string, more: Partial<Submission> = {}) {
	const transport = await loadFixtures([fixtureFolder(slug)]);
	const { facts } = await checkSubmission(
		{ codeUrl: codeUrl(slug), playableUrl: "", ...more },
		transport,
		options,
	);
	return facts;
}

const decided = (facts: Facts, answers: Record<string, Answer> = {}) =>
	buildReport(facts, answers, options);

describe("the assisted rules in the catalogue", () => {
	const assisted = rules.filter(
		(rule) => rule.mode === "assisted" && rule.milestone === undefined,
	);

	it("each has a check that decides it, and a question with evidence to show", () => {
		expect(assisted.length).toBeGreaterThan(40);
		for (const rule of assisted) {
			expect(checks.has(rule.id), `${rule.id} has no check`).toBe(true);
			expect(rule.question?.text, rule.id).toBeTruthy();
			expect(rule.question?.evidence.length, rule.id).toBeGreaterThan(0);
		}
	});

	it("leaves no version 1 rule without a check", async () => {
		const facts = await factsOf("draarivpatel-ui__hackpad");
		expect(decided(facts).notImplemented).toEqual([]);
	});
});

describe("the questions a report asks, on recorded repositories", () => {
	it.each(slugs)(
		"%s: each open question has evidence and is settled by each answer",
		async (slug) => {
			const facts = await factsOf(slug);
			const report = decided(facts);
			const questions = report.results.filter(
				(result) =>
					result.status === "review" &&
					result.review?.kind === "question" &&
					rules.find((rule) => rule.id === result.ruleId)?.mode === "assisted",
			);
			expect(questions.length, slug).toBeGreaterThan(0);
			for (const question of questions) {
				expect(question.evidence.length, question.ruleId).toBeGreaterThan(0);
				const level = rules.find((rule) => rule.id === question.ruleId)?.level;
				const answered = (answer: Answer) =>
					decided(facts, { [question.ruleId]: answer }).results.find(
						(result) => result.ruleId === question.ruleId,
					)?.status;
				expect(answered("yes"), question.ruleId).toBe("pass");
				expect(answered("no"), question.ruleId).toBe(
					level === "required" ? "fail" : "warn",
				);
				expect(answered("unsure"), question.ruleId).toBe("review");
				expect(answered("na"), question.ruleId).toBe("na");
			}
		},
	);
});

describe("the ways to a verdict of not eligible", () => {
	it.each([
		"ELIG-NOT-PAID-WORK",
		"ELIG-NOT-SCHOOL",
		"ELIG-NOT-EXT-HACKATHON",
		"ELIG-ORIGINAL",
	])("a person's no to %s", async (id) => {
		const facts = await factsOf("draarivpatel-ui__hackpad");
		expect(decided(facts).verdict).not.toBe("not-eligible");
		expect(decided(facts, { [id]: "no" }).verdict).toBe("not-eligible");
		expect(decided(facts, { [id]: "yes" }).verdict).not.toBe("not-eligible");
	});

	it("a disallowed format: a link to Scratch", async () => {
		const facts = await factsOf("draarivpatel-ui__hackpad", {
			description:
				"A game made in Scratch: https://scratch.mit.edu/projects/12345/",
		});
		const report = decided(facts);
		expect(
			report.results.find((result) => result.ruleId === "ELIG-FORMAT")?.status,
		).toBe("fail");
		expect(report.verdict).toBe("not-eligible");
	});

	it("none of these on a duplicate: two rows of a batch with one repository", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			fixtureFolder("Durburz__interphase"),
		]);
		const { entries } = await runBatch(
			[
				{ codeUrl: "https://github.com/pod4g/hiper", playableUrl: "" },
				{ codeUrl: "https://github.com/Durburz/interphase", playableUrl: "" },
				{ codeUrl: "https://github.com/pod4g/hiper.git", playableUrl: "" },
			],
			transport,
			options,
		);
		const [first, other] = entries;
		if (!first || !other) throw new Error("the batch did not finish");
		const justified = (answer: Answer) =>
			decided(first.facts, { "DUP-JUSTIFIED": answer }).verdict;
		expect(justified("no")).toBe("not-eligible");
		expect(justified("yes")).not.toBe("not-eligible");
		// The row that shares nothing is not asked, so a stray answer does not count.
		expect(decided(other.facts, { "DUP-JUSTIFIED": "no" }).verdict).not.toBe(
			"not-eligible",
		);
	});
});
