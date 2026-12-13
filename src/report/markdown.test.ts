import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import type { Verdict } from "../model/outcome.ts";
import { toMarkdown } from "./markdown.ts";
import { reportOf, result, timeOrMoneyWords } from "./test-report.ts";

const lines = (markdown: string) => markdown.split("\n");

describe("toMarkdown: the top of the report", () => {
	it.each(Object.keys(verdictText) as Verdict[])(
		"states the %s verdict in the words of the catalogue, with what happens next",
		(verdict) => {
			const text = verdictText[verdict];
			const markdown = toMarkdown(
				reportOf(verdict, [result("CODE-PUBLIC", "pass")]),
			);
			expect(lines(markdown)[0]).toBe("# shipshape report");
			expect(markdown).toContain(
				`**Verdict: ${text.label}.** ${text.summary} ${text.next}`,
			);
		},
	);

	it("counts the results in one sentence, telling an open question from an unreadable page", () => {
		const markdown = toMarkdown(
			reportOf("needs-changes", [
				result("CODE-PUBLIC", "fail"),
				result("README-TECH", "warn"),
				result("PLAY-PUBLIC", "review"),
				result("PLAY-REACHABLE", "review", {
					review: { kind: "unavailable", why: { reason: "timeout" } },
				}),
				result("HIST-MULTI", "pass"),
				result("HW-BOM", "na"),
			]),
		);
		expect(markdown).toContain(
			"1 failed, 1 warning, 1 waiting for a person, 1 could not be read, 1 passed, 1 not applicable",
		);
	});

	it("says what was submitted, what type it is, when it was checked and by which version", () => {
		const markdown = toMarkdown(reportOf("ready", []));
		expect(markdown).toContain(
			"- Code URL: <https://github.com/someone/project>",
		);
		expect(markdown).toContain(
			"- Playable URL: <https://project.example.test/>",
		);
		expect(markdown).toContain(
			"- Screenshot: <https://project.example.test/shot.png>",
		);
		expect(markdown).toContain("- Description: A small project.");
		expect(markdown).toContain(
			"- Project type: web-app (detected, high confidence)",
		);
		expect(markdown).toContain(
			"- Checked: 2026-12-12 12:00 UTC, with shipshape 1.2.3",
		);
	});

	it.each([
		[
			"medium",
			false,
			"(detected, medium confidence; if it is wrong, set it with --type or in the form, and check again)",
		],
		["high", false, "(detected, high confidence)"],
		["low", true, "(chosen by the person)"],
	])(
		"says how to set the type only for a guess that could be wrong: %s confidence, chosen by the person %s",
		(confidence, overridden, shown) => {
			const markdown = toMarkdown(
				reportOf("ready", [], {
					types: { chosen: ["cli"], detected: ["cli"], overridden, confidence },
				}),
			);
			expect(markdown).toContain(`- Project type: cli ${shown}`);
		},
	);

	it("says a field that was not given, and a type the person chose, and a type nobody knows", () => {
		const given = reportOf("undecided", [], {
			submission: {
				codeUrl: "https://github.com/someone/project",
				playableUrl: "https://project.example.test/",
			},
			types: {
				chosen: ["cli", "library"],
				detected: [],
				overridden: true,
				confidence: "low",
			},
		});
		const markdown = toMarkdown(given);
		expect(markdown).toContain("- Screenshot: not given");
		expect(markdown).toContain("- Description: not given");
		expect(markdown).toContain(
			"- Project type: cli, library (chosen by the person)",
		);
		const unknown = toMarkdown(
			reportOf("undecided", [], {
				types: {
					chosen: [],
					detected: [],
					overridden: false,
					confidence: "low",
				},
			}),
		);
		expect(unknown).toContain("- Project type: not known");
	});

	it("shows what is left of the GitHub request limit, when the report has it", () => {
		const markdown = toMarkdown(
			reportOf("ready", [], {
				rateLimit: {
					limit: 60,
					remaining: 47,
					resetAt: "2026-12-12T13:20:00Z",
				},
			}),
		);
		expect(markdown).toContain(
			"- GitHub requests left: 47 of 60, the limit resets at 2026-12-12 13:20 UTC",
		);
		expect(toMarkdown(reportOf("ready", []))).not.toContain("requests left");
	});

	it("names the host when the limit is not GitHub's", () => {
		const markdown = toMarkdown(
			reportOf("ready", [], {
				rateLimit: {
					limit: 500,
					remaining: 480,
					resetAt: "2026-12-12T13:20:00Z",
					service: "GitLab",
				},
			}),
		);
		expect(markdown).toContain(
			"- GitLab requests left: 480 of 500, the limit resets at 2026-12-12 13:20 UTC",
		);
	});

	it("keeps text of the submission from turning into formatting", () => {
		const markdown = toMarkdown(
			reportOf("ready", [], {
				submission: {
					codeUrl: "https://github.com/someone/project",
					playableUrl: "https://project.example.test/",
					description:
						"![x](http://t.test/p.png) <img src=x onerror=alert(1)> **loud**",
				},
			}),
		);
		expect(markdown).not.toMatch(/(?<!\\)<img/);
		expect(markdown).not.toMatch(/(?<!\\)!\[x\]/);
		expect(markdown).toContain("\\*\\*loud\\*\\*");
	});
});

describe("toMarkdown: why a verdict is open", () => {
	it("lists each reason", () => {
		const markdown = toMarkdown(
			reportOf("undecided", [], {
				open: [
					{ kind: "question", ruleIds: ["CODE-FULL", "PLAY-PUBLIC"] },
					{ kind: "unavailable", ruleIds: ["PLAY-REACHABLE"] },
					{ kind: "not-implemented", ruleIds: ["HW-BOM"] },
					{ kind: "type-unknown" },
				],
			}),
		);
		expect(markdown).toContain("## Why this is not decided yet");
		expect(markdown).toContain(
			"- Required rules wait for an answer: `CODE-FULL`, `PLAY-PUBLIC`.",
		);
		expect(markdown).toContain(
			"- A required rule could not be read here: `PLAY-REACHABLE`.",
		);
		expect(markdown).toContain("- A rule has no check yet: `HW-BOM`.");
		expect(markdown).toContain("The project's type is not known");
	});

	it("has no such section when nothing is open", () => {
		expect(toMarkdown(reportOf("ready", []))).not.toContain(
			"Why this is not decided yet",
		);
	});
});

describe("toMarkdown: the results", () => {
	const mixed = reportOf("needs-changes", [
		result("FIELD-CODE-URL", "pass"),
		result("README-SETUP", "fail"),
		result("README-TECH", "warn"),
		result("README-PRESENT", "pass"),
		result("HIST-MULTI", "fail"),
		result("HW-BOM", "na"),
	]);
	const markdown = toMarkdown(mixed);

	it("groups the results by area in the order of the guidelines", () => {
		const headings = lines(markdown).filter((line) => line.startsWith("### "));
		expect(headings).toEqual([
			"### Submission fields",
			"### README",
			"### History",
		]);
	});

	it("puts what needs attention before the passes within an area", () => {
		const readme = markdown.slice(
			markdown.indexOf("### README"),
			markdown.indexOf("### History"),
		);
		const order = ["README-SETUP", "README-TECH", "README-PRESENT"].map((id) =>
			readme.indexOf(`\`${id}\``),
		);
		expect(order).toEqual([...order].sort((a, b) => a - b));
		expect(order.every((at) => at > 0)).toBe(true);
	});

	it("gives a failure its own heading, with the level, what was found, the evidence, the fix and the source", () => {
		const block = markdown.slice(
			markdown.indexOf("#### Fail:"),
			markdown.indexOf("#### Warning:"),
		);
		expect(block).toContain(
			"#### Fail: The README explains how to set the project up (`README-SETUP`)",
		);
		expect(block).toContain("Required rule. Found for README-SETUP.");
		expect(block).toContain("Evidence:\n\n- Found: value of README-SETUP");
		expect(block).toContain("**How to fix:** Fix for README-SETUP.");
		expect(block).toMatch(/Source: \[[^\]]+\]\(https:\/\/[^)]+\)/);
	});

	it("says a recommended rule is recommended", () => {
		expect(markdown).toContain("Recommended rule. Found for README-TECH.");
	});

	it("heads the passes of an area that also has failures, so they do not read as part of the last one", () => {
		const readme = markdown.slice(
			markdown.indexOf("### README"),
			markdown.indexOf("### History"),
		);
		expect(readme).toMatch(
			/\n#### Passed \(1\)\n\n- \*\*Pass\*\* \(`README-PRESENT`\)/,
		);
		const fields = markdown.slice(
			markdown.indexOf("### Submission fields"),
			markdown.indexOf("### README"),
		);
		expect(fields).not.toContain("Passed (");
	});

	it("shows a pass as a list item with its evidence under it", () => {
		expect(markdown).toContain(
			"- **Pass** (`README-PRESENT`): Found for README-PRESENT.\n  - Found: value of README-PRESENT",
		);
	});

	it("shows a passed question that a person answered by its title, and the answer", () => {
		const answered = toMarkdown(
			reportOf("ready", [
				result("HIST-STORY", "pass", {
					summary: "42 commits on 8 days. Does the history show it?",
					answer: "yes",
				}),
			]),
		);
		expect(answered).toContain(
			"- **Pass** (`HIST-STORY`): The history shows the project being built step by step. Answered yes.",
		);
	});

	it("leaves a rule that does not apply out of the areas and names it at the end", () => {
		expect(markdown).not.toContain("### Hardware files");
		expect(markdown).toContain("## Rules for other kinds of project");
		expect(markdown).toContain(
			"These 1 rules are written for other kinds of project than this one, so they were not applied: `HW-BOM`.",
		);
	});

	it("has no results section for no results", () => {
		const empty = toMarkdown(reportOf("ready", []));
		expect(empty).not.toContain("## Results by area");
		expect(empty).not.toContain("## Rules for other kinds of project");
	});

	it("shows a result of a rule the catalogue does not know by its id", () => {
		const unknown = toMarkdown(
			reportOf("needs-changes", [result("SOME-OTHER", "fail")]),
		);
		expect(unknown).toContain("### Other");
		expect(unknown).toContain("#### Fail: SOME-OTHER (`SOME-OTHER`)");
	});
});

describe("toMarkdown: what waits for a person, and what could not be read", () => {
	it("says why a page could not be read, in plain words", () => {
		const markdown = toMarkdown(
			reportOf("undecided", [
				result("PLAY-REACHABLE", "review", {
					summary: "The site could not be asked.",
					review: { kind: "unavailable", why: { reason: "browser-cors" } },
				}),
			]),
		);
		expect(markdown).toContain(
			"#### Could not be read: The Playable URL loads",
		);
		expect(markdown).toContain(
			"Could not be read: this browser is not allowed to read that page (the command line tool can).",
		);
	});

	it("shows the question of an assisted rule and its hint, once", () => {
		const markdown = toMarkdown(
			reportOf("undecided", [
				result("SHOT-REPRESENTS", "review", { summary: "An image loaded." }),
			]),
		);
		expect(markdown).toContain(
			"#### Needs a person: The screenshot represents the project",
		);
		expect(markdown).toContain(
			"Question: Does the image show the real project",
		);
		expect(markdown).toContain(
			"Hint: A logo, banner or stock image does not count.",
		);
	});

	it("does not repeat a question that the summary already ends with", () => {
		const question =
			"Does the commit history show the project being built step by step?";
		const markdown = toMarkdown(
			reportOf("undecided", [
				result("HIST-STORY", "review", {
					summary: `42 commits on 8 days. ${question}`,
				}),
			]),
		);
		expect(markdown.split(question)).toHaveLength(2);
		expect(markdown).not.toContain("Question:");
	});
});

describe("toMarkdown: sources and wording", () => {
	it("never points at a page about time records, even for a rule that cites one", () => {
		const markdown = toMarkdown(
			reportOf("ready", [result("HIST-STORY", "review")]),
		);
		expect(markdown).toContain("Source: [Required Submission Fields]");
		expect(markdown).not.toMatch(/Override|Deflation/);
	});

	it("never says anything about hours or money, for any rule of the catalogue", () => {
		const everything = rules.flatMap((rule) =>
			rule.implementedBy === undefined
				? [
						result(rule.id, "fail"),
						result(rule.id, "review"),
						result(rule.id, "pass"),
					]
				: [],
		);
		const markdown = toMarkdown(
			reportOf(
				"needs-changes",
				everything.map((r) => ({ ...r, fix: ruleFix(r.ruleId) })),
			),
		);
		expect(markdown).not.toMatch(timeOrMoneyWords);
	});

	it("spells Hack Club exactly, wherever a rule or a page names it", () => {
		const everything = rules.flatMap((rule) =>
			rule.implementedBy === undefined ? [result(rule.id, "fail")] : [],
		);
		const markdown = toMarkdown(reportOf("needs-changes", everything));
		expect(markdown).toContain("Hack Club");
		// An address is not a spelling: the guidelines live on hackclub.gitbook.io.
		const text = markdown.replace(/https?:\/\/[^\s)]+/g, "");
		expect(text.replace(/Hack Club/g, "")).not.toMatch(/hack\s*club/i);
	});

	it("is the same text every time, and ends with one newline", () => {
		const report = reportOf("needs-changes", [result("README-SETUP", "fail")]);
		const once = toMarkdown(report);
		expect(toMarkdown(report)).toBe(once);
		expect(once.endsWith("\n")).toBe(true);
		expect(once.endsWith("\n\n")).toBe(false);
	});
});

function ruleFix(id: string): string {
	return rules.find((rule) => rule.id === id)?.fix ?? "";
}
