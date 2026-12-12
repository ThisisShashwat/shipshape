import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import { descriptionChecks } from "./description.ts";
import {
	contextOf,
	failed,
	fullSubmission,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Every description, README, file list and manifest here is hand-made (synthetic).
const words = (count: number) =>
	Array.from({ length: count }, (_, i) => `word${i}`).join(" ");

function run(
	id: string,
	description: string | undefined,
	overrides: Partial<Facts> = {},
) {
	const check = descriptionChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	const { description: _unused, ...rest } = fullSubmission;
	return check(
		contextOf({
			submission: {
				...rest,
				...(description === undefined ? {} : { description }),
			},
			repo: read(repoFacts()),
			readme: readmeOf("# Tuido\n\nA todo list."),
			tree: read(treeOf("README.md", "src/main.py")),
			files: read({}),
			...overrides,
		}),
	);
}

const evidenceText = (outcome: Outcome) =>
	"evidence" in outcome
		? outcome.evidence.map((e) => `${e.label}: ${e.value}`).join("\n")
		: "";

describe("DESC-CLEAR", () => {
	it.each([
		[1, "notMet"],
		[5, "notMet"],
		[6, "borderline"],
		[9, "borderline"],
		[10, "met"],
		[200, "met"],
		[201, "borderline"],
	])("%i words is %s", (count, kind) => {
		expect(run("DESC-CLEAR", words(count)).kind).toBe(kind);
	});

	it("says the count, and what is asked for, in the summary", () => {
		expect(run("DESC-CLEAR", words(4))).toMatchObject({
			summary: expect.stringContaining("4 words, too short"),
		});
		expect(run("DESC-CLEAR", words(8))).toMatchObject({
			summary: expect.stringContaining("10 or more"),
		});
		expect(run("DESC-CLEAR", words(250))).toMatchObject({
			summary: expect.stringContaining("not a manual"),
		});
	});

	it("is not applicable with no description, or a blank one", () => {
		expect(run("DESC-CLEAR", undefined)).toMatchObject({
			kind: "notApplicable",
		});
		expect(run("DESC-CLEAR", "   ")).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("FIELD-DESC"),
		});
	});

	it.each([
		"test",
		"Test!",
		"asdf",
		"My project",
		"my-app",
		"Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do",
		"...",
		"N/A",
		"TODO",
	])("%j is a placeholder, however long", (text) => {
		expect(run("DESC-CLEAR", text)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("placeholder"),
		});
	});

	it("is not a placeholder when the words are only part of a real description", () => {
		expect(
			run("DESC-CLEAR", "A test runner that shows which tests are the slowest")
				.kind,
		).toBe("met");
	});

	it("only the name of the repository is not met", () => {
		const result = run("DESC-CLEAR", "Snake Game", {
			submission: {
				...fullSubmission,
				codeUrl: "https://github.com/o/snake-game",
				description: "Snake Game",
			},
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The description is only the name of the repository.",
		});
	});

	it("only the title of the README is not met", () => {
		const result = run("DESC-CLEAR", "Tuido  Todo List!", {
			readme: readmeOf("# Tuido Todo List\n\nSome words follow here."),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The description is only the title of the README.",
		});
	});

	it("still judges the length when the README could not be read", () => {
		const why: Why = { reason: "timeout" };
		expect(run("DESC-CLEAR", words(12), { readme: failed(why) }).kind).toBe(
			"met",
		);
	});

	it("shows the description and its word count as evidence", () => {
		expect(evidenceText(run("DESC-CLEAR", words(12)))).toBe(
			`Description: ${words(12)} (12 words)`,
		);
	});

	it("cuts a very long description in the evidence", () => {
		expect(evidenceText(run("DESC-CLEAR", words(250)))).toContain(
			"... (250 words)",
		);
	});
});

describe("DESC-MATCHES", () => {
	const question = ruleById.get("DESC-MATCHES")?.question;

	it("asks, with the evidence label the catalogue names", () => {
		const result = run(
			"DESC-MATCHES",
			"Tracks your habits and shows weekly charts",
		);
		expect(result.kind).toBe("needsPerson");
		expect(
			"evidence" in result ? result.evidence.map((e) => e.label) : [],
		).toEqual(question?.evidence);
	});

	it("is not applicable with no description", () => {
		expect(run("DESC-MATCHES", undefined)).toMatchObject({
			kind: "notApplicable",
		});
	});

	it("marks a claim found in the README, and one found nowhere", () => {
		const result = run("DESC-MATCHES", "Tracks habits, Google login", {
			readme: readmeOf("# T\n\nTracking habits with a simple login page."),
		});
		const text = evidenceText(result);
		expect(text).toContain(
			'found: "Tracks habits" (tracks: README; habits: README)',
		);
		expect(text).toContain(
			'partly found: "Google login" (google: not found; login: README)',
		);
	});

	it("says a claim is not found when none of its words is anywhere", () => {
		const result = run("DESC-MATCHES", "Streams radio");
		expect(evidenceText(result)).toContain(
			'not found: "Streams radio" (streams: not found; radio: not found)',
		);
	});

	it("counts the claims in the summary", () => {
		const result = run(
			"DESC-MATCHES",
			"Tracks habits, Google login, Streams radio",
			{
				readme: readmeOf("# T\n\nTracking habits with a login page."),
			},
		);
		expect(result).toMatchObject({
			summary:
				"The description makes 3 claims: 1 found in the project, 1 partly, 1 not. Does the project do what the description says?",
		});
	});

	it("finds words in the declared packages", () => {
		const result = run("DESC-MATCHES", "Draws charts", {
			files: read({
				"package.json": {
					ok: true as const,
					text: '{"dependencies":{"chart.js":"4"}}',
					truncated: false,
				},
			}),
		});
		expect(evidenceText(result)).toContain("charts: packages");
	});

	it("finds words in file names, including camel case", () => {
		const result = run("DESC-MATCHES", "Google login", {
			tree: read(treeOf("src/GoogleAuth.ts", "src/login_page.py")),
		});
		expect(evidenceText(result)).toContain(
			'found: "Google login" (google: file names; login: file names)',
		);
	});

	it("does not search folders of other people's code", () => {
		const result = run("DESC-MATCHES", "Streams radio", {
			tree: read(treeOf("node_modules/radio/index.js")),
		});
		expect(evidenceText(result)).toContain("radio: not found");
	});

	it("lists every place a word appears", () => {
		const result = run("DESC-MATCHES", "Chess", {
			readme: readmeOf("# T\n\nPlay chess."),
			tree: read(treeOf("chess.py")),
		});
		expect(evidenceText(result)).toContain("chess: README, file names");
	});

	it("says what it could not search", () => {
		const result = run("DESC-MATCHES", "Streams radio", {
			readme: failed({ reason: "not-found" }),
			files: failed({ reason: "timeout" }),
		});
		expect(result.kind).toBe("needsPerson");
		expect(evidenceText(result)).toContain(
			"Not searched (could not be read): the README, the packages",
		);
	});

	it("says there is nothing to look for in a description of general words", () => {
		const result = run("DESC-MATCHES", "A simple web app.");
		expect(result).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("no specific claim"),
		});
		expect(evidenceText(result)).toContain("no specific claim to look for");
	});

	it("is unavailable when the repository could not be read", () => {
		const why: Why = { reason: "not-found" };
		expect(
			run("DESC-MATCHES", "Streams radio", { repo: failed(why) }),
		).toMatchObject({
			kind: "unavailable",
			summary: expect.stringContaining("The repository"),
		});
	});

	it("is unavailable when neither the README nor the file list could be read", () => {
		const why: Why = { reason: "rate-limited" };
		expect(
			run("DESC-MATCHES", "Streams radio", {
				readme: failed(why),
				tree: failed(why),
			}),
		).toMatchObject({ kind: "unavailable", why });
	});
});
