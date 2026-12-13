import { describe, expect, it } from "vitest";
import { starterTemplates } from "../catalogue/templates.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import { readmeChecks } from "./readme.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Every README here is hand-made (synthetic), except the starter text, which is the bundled copy.
const cra =
	starterTemplates
		.find((template) => template.id === "create-react-app")
		?.versions[0]?.lines.join("\n") ?? "";

const prose = (words: number) =>
	Array.from({ length: words }, (_, i) => `word${i}`).join(" ");

function run(id: string, overrides: Partial<Facts>) {
	const check = readmeChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "main.py")),
			...overrides,
		}),
	);
}

const runOn = (id: string, markdown: string) =>
	run(id, { readme: readmeOf(markdown) });

describe("README-PRESENT", () => {
	it("a README at the top level is met and named", () => {
		const result = run("README-PRESENT", { readme: readmeOf("# x") });
		expect(result).toMatchObject({
			kind: "met",
			summary: "The repository has a README (README.md).",
		});
		expect(result).toMatchObject({
			evidence: [{ label: "README", value: "README.md" }],
		});
	});

	it("a README in docs/ is met with a note", () => {
		const result = run("README-PRESENT", {
			readme: readmeOf("# x"),
			tree: read(treeOf("docs/README.md", "main.py")),
		});
		expect(result.kind).toBe("met");
		expect(result).toMatchObject({
			summary: expect.stringContaining("in docs/README.md rather than"),
		});
	});

	it("prefers .github over the top level, as GitHub does", () => {
		const result = run("README-PRESENT", {
			readme: readmeOf("# x"),
			tree: read(treeOf("README.md", ".github/README.md")),
		});
		expect(result).toMatchObject({
			summary: expect.stringContaining(".github/README.md"),
		});
	});

	it("a README GitHub found that the file list does not show is still met", () => {
		const result = run("README-PRESENT", {
			readme: readmeOf("# x"),
			tree: read(treeOf("main.py")),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: "The repository has a README.",
			evidence: [{ value: "found by GitHub" }],
		});
	});

	it("a README is found even when the file list could not be read", () => {
		const result = run("README-PRESENT", {
			readme: readmeOf("# x"),
			tree: failed({ reason: "timeout" }),
		});
		expect(result.kind).toBe("met");
	});

	it("says when only the first part of a long README was read", () => {
		const whole = readmeOf("# x");
		if (!whole.ok) throw new Error("the README should have been read");
		const result = run("README-PRESENT", {
			readme: read({ ...whole.value, truncated: true }),
		});
		expect(result).toMatchObject({
			evidence: [{ label: "README" }, { label: "Note" }],
		});
	});

	it("no README on a repository that was read is not met", () => {
		const result = run("README-PRESENT", {
			readme: failed({ reason: "not-found" }),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The repository has no README.",
			evidence: [{ label: "README", value: "not found" }],
		});
	});

	it("a repository that could not be read is unavailable, not a missing README", () => {
		const why: Why = { reason: "not-found" };
		const result = run("README-PRESENT", {
			repo: failed(why),
			readme: failed(why),
		});
		expect(result).toMatchObject({
			kind: "unavailable",
			summary: expect.stringContaining("The repository could not be read"),
		});
	});

	it.each<Why>([
		{ reason: "timeout" },
		{ reason: "rate-limited" },
		{ reason: "forbidden" },
	])("a README that could not be read for %j is unavailable", (why) => {
		const result = run("README-PRESENT", { readme: failed(why) });
		expect(result).toMatchObject({ kind: "unavailable", why });
	});
});

describe("every rule that reads the README", () => {
	const ids = ["README-WHAT", "README-SUBSTANCE", "README-NOT-TEMPLATE"];

	it.each(ids)("%s steps aside when there is no README", (id) => {
		const result = run(id, { readme: failed({ reason: "not-found" }) });
		expect(result).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("README-PRESENT"),
		});
	});

	it.each(ids)("%s is unavailable when the README could not be read", (id) => {
		const result = run(id, { readme: failed({ reason: "timeout" }) });
		expect(result).toMatchObject({
			kind: "unavailable",
			why: { reason: "timeout" },
		});
	});

	it.each(ids)("%s blames the repository when that could not be read", (id) => {
		const why: Why = { reason: "not-found" };
		const result = run(id, { repo: failed(why), readme: failed(why) });
		expect(result).toMatchObject({
			kind: "unavailable",
			summary: expect.stringContaining("The repository"),
		});
	});
});

describe("README-WHAT", () => {
	it("a first paragraph of 10 words is met", () => {
		const result = runOn(
			"README-WHAT",
			"# Tuido\n\nA small todo list for people who like the keyboard.\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README opens with a paragraph of 10 words.",
		});
	});

	it("a paragraph after badges and a row of links counts as the first", () => {
		const result = runOn(
			"README-WHAT",
			"# T\n\n![build](https://img.shields.io/badge/a-b-green)\n\n[English](a) | [Deutsch](b)\n\nA tool that turns notes into a weekly digest for you.\n",
		);
		expect(result.kind).toBe("met");
	});

	it("exactly 6 words is met, 5 is not", () => {
		expect(runOn("README-WHAT", `# T\n\n${prose(6)}`).kind).toBe("met");
		expect(runOn("README-WHAT", `# T\n\n${prose(5)}`).kind).toBe("borderline");
	});

	it("a short first paragraph is rescued by an About section with enough words", () => {
		const result = runOn(
			"README-WHAT",
			`# T\n\nTodo app.\n\n## About\n\n${prose(20)}\n`,
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining('The section "About"'),
		});
	});

	it("a short first line such as 'Try it live' before the real paragraph is not the opening", () => {
		const result = runOn(
			"README-WHAT",
			"# AarivOS\n\n**Try it live:** [https://x.example/](https://x.example/)\n\nI built AarivOS for the Hack Club webOS mission as a desktop in a browser tab.\n\n## Why\n\nMore.\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(
				"opens with a short line and then a paragraph of",
			),
			evidence: [
				{ label: "First paragraph" },
				{ label: "Longest opening paragraph" },
			],
		});
	});

	it("a sentence in a heading right under the title says what the project is", () => {
		const result = runOn(
			"README-WHAT",
			"## notes.example.org\n\n### A website that lists all of the open meetups in Norway.\n\nDeployed at https://notes.example.org\n\n### To self host:\n\n```sh\nnpm start\n```\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("The line under the title says"),
			evidence: [
				{ label: "First paragraph" },
				{
					label: "Line under the title",
					value:
						"A website that lists all of the open meetups in Norway. (11 words)",
				},
			],
		});
	});

	it("a tagline under the title after badges counts too", () => {
		const result = runOn(
			"README-WHAT",
			"# Meetups\n\n![build](https://img.shields.io/badge/a-b-green)\n\n#### Lists every open meetup in Norway, by city.\n",
		);
		expect(result.kind).toBe("met");
	});

	it("a subtitle in HTML under an HTML title says what the project is", () => {
		const result = runOn(
			"README-WHAT",
			"<div>\n  <h1>Metro</h1>\n  <h3>A Material Design music client for Android and desktop</h3>\n</div>\n\n[Discord](https://discord.gg/x)\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			evidence: [
				{ label: "First paragraph" },
				{
					label: "Line under the title",
					value:
						"A Material Design music client for Android and desktop (9 words)",
				},
			],
		});
	});

	it("a README that holds its translations says what the project is under the language heading", () => {
		const result = runOn(
			"README-WHAT",
			"# Meetups\n\n`meetups`\n\n[English](#english) | [中文](#中文)\n\n## English\n\nA website that lists every open meetup in Norway, by city.\n\n## 中文\n\n一个列出挪威所有公开聚会的网站。\n",
		);
		expect(result.kind).toBe("met");
	});

	it("a heading under the title that is a label, not a sentence, is not a tagline", () => {
		const result = runOn(
			"README-WHAT",
			"# Meetups\n\n### To self host this on your own machine:\n\nTodo.\n",
		);
		expect(result.kind).toBe("borderline");
	});

	it("a short sentence in a heading under the title is not enough", () => {
		const result = runOn("README-WHAT", "# Meetups\n\n### A meetup list.\n");
		expect(result.kind).not.toBe("met");
	});

	it("a sentence in a heading further down is a section, not a tagline", () => {
		const result = runOn(
			"README-WHAT",
			"# Meetups\n\nA list.\n\n### Lists every open meetup in Norway by city.\n",
		);
		expect(result.kind).toBe("borderline");
	});

	it("a long paragraph below the first section heading is not the opening", () => {
		const result = runOn(
			"README-WHAT",
			`# T\n\nTry it live.\n\n## Why\n\n${prose(30)}\n`,
		);
		expect(result.kind).toBe("borderline");
	});

	it("an About heading with almost nothing under it does not count", () => {
		const result = runOn(
			"README-WHAT",
			"# T\n\nTodo app.\n\n## About\n\nA todo.\n",
		);
		expect(result.kind).toBe("borderline");
	});

	it("a short first paragraph is borderline and says how many words", () => {
		const result = runOn("README-WHAT", "# T\n\nA todo app.\n");
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("3 words"),
		});
	});

	it("only a list is borderline", () => {
		const result = runOn(
			"README-WHAT",
			"# T\n\n- fast to start\n- works offline\n- small\n",
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("only a list"),
		});
	});

	it("a title and badges only is not met", () => {
		const result = runOn(
			"README-WHAT",
			"# T\n\n[![build](https://img.shields.io/badge/a-b-green)](https://x.y)\n",
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no text of its own"),
		});
	});

	it("an empty README is not met", () => {
		expect(runOn("README-WHAT", "").kind).toBe("notMet");
	});

	it("an unchanged starter README is not met, and names the starter", () => {
		const result = runOn("README-WHAT", cra);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("came with Create React App"),
		});
	});

	it("shows the first paragraph and its word count as evidence", () => {
		const result = runOn("README-WHAT", `# T\n\n${prose(9)}`);
		expect(result).toMatchObject({
			evidence: [
				{
					label: "First paragraph",
					value: expect.stringContaining("(9 words)"),
					url: "https://github.com/o/r",
				},
			],
		});
	});

	it("cuts a long first paragraph in the evidence", () => {
		const result = runOn("README-WHAT", `# T\n\n${prose(120)}`);
		expect(result).toMatchObject({
			evidence: [{ value: expect.stringContaining("... (120 words)") }],
		});
	});
});

describe("README-SUBSTANCE", () => {
	it.each([
		[0, "notMet"],
		[24, "notMet"],
		[25, "borderline"],
		[59, "borderline"],
		[60, "met"],
		[400, "met"],
	])("%i words of prose is %s", (words, kind) => {
		const result = runOn("README-SUBSTANCE", `# T\n\n${prose(words)}`);
		expect(result.kind).toBe(kind);
	});

	it("counts list items and table rows as prose, and not headings, badges, links or code", () => {
		const markdown = [
			"# Title with several words in it",
			"",
			"![b](https://img.shields.io/badge/a-b-green)",
			"",
			"[Read the docs now](https://x.y)",
			"",
			"```bash",
			"npm install some package please",
			"```",
			"",
			`- ${prose(30)}`,
			"",
		].join("\n");
		const result = runOn("README-SUBSTANCE", markdown);
		expect(result).toMatchObject({
			kind: "borderline",
			evidence: [
				{ label: "Words of prose", value: expect.stringContaining("30") },
			],
		});
	});

	it("says the count in the summary", () => {
		const result = runOn("README-SUBSTANCE", `# T\n\n${prose(10)}`);
		expect(result).toMatchObject({
			summary: expect.stringContaining("10 words of prose: a stub"),
		});
	});

	it("does not count the words of an unchanged starter README: they are not the project's", () => {
		const result = runOn("README-SUBSTANCE", cra);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringMatching(
				/^The README has 0 words of prose of its own, not counting the text that came with Create React App \(\d+ words\): a stub/,
			),
		});
	});

	it("counts only the author's words when they are added to a starter README", () => {
		const result = runOn("README-SUBSTANCE", `${cra}\n\n${prose(40)}\n`);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("40 words of prose of its own"),
			evidence: [
				{
					label: "Words of prose",
					value: expect.stringMatching(
						/^40 \(.*not counted.*neither is the text that came with Create React App \(\d+ words\)\)$/,
					),
				},
			],
		});
	});

	it("a few leftover starter lines beside plenty of the author's text still count as substance", () => {
		const own = Array.from(
			{ length: 12 },
			(_, i) =>
				`This project number ${i} keeps notes for people who study a lot at night.`,
		).join("\n\n");
		const result = runOn(
			"README-SUBSTANCE",
			`# Notes\n\n${own}\n\nThis project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).\n`,
		);
		expect(result.kind).toBe("met");
	});
});

describe("README-NOT-TEMPLATE", () => {
	it("a README with no starter text is met", () => {
		const result = runOn("README-NOT-TEMPLATE", `# T\n\n${prose(80)}`);
		expect(result).toMatchObject({
			kind: "met",
			evidence: [{ label: "Starter text", value: "none found" }],
		});
	});

	it("an unchanged starter README is not met", () => {
		const result = runOn("README-NOT-TEMPLATE", cra);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no words of its own"),
		});
	});

	it("a starter plus one sentence of the author's is not met when the starter dominates", () => {
		const result = runOn(
			"README-NOT-TEMPLATE",
			`${cra}\n\nThis is my todo app for school.\n`,
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringMatching(/^\d+% of the README is the unchanged/),
		});
	});

	it("starter lines next to the project's own text are borderline, 'leftover starter text'", () => {
		const own = Array.from(
			{ length: 12 },
			(_, i) =>
				`This project number ${i} keeps notes for people who study a lot at night.`,
		).join("\n\n");
		const result = runOn(
			"README-NOT-TEMPLATE",
			`# Notes\n\n${own}\n\nThis project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).\n`,
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("leftover text from Create React App"),
		});
	});

	it("shows the starter, the share and the author's own words as evidence", () => {
		const result = runOn("README-NOT-TEMPLATE", cra);
		expect(result).toMatchObject({
			evidence: [
				{ label: "Closest starter", value: "Create React App" },
				{ value: "100%" },
				{ label: "Starter sentences" },
				{ label: "Words of the README's own prose", value: "0" },
			],
		});
	});
});
