import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import type { Verdict } from "../model/outcome.ts";
import { reviewComment } from "./comment.ts";
import { reportOf, result, timeOrMoneyWords } from "./test-report.ts";

const intro =
	"Thanks for submitting your project! It was checked against the Hack Club project submission guidelines.";

/** The headings of the comment, in order of appearance. */
const headings = (comment: string) =>
	comment.split("\n").filter((line) => /^\*\*[^*]+\*\*/.test(line));

describe("reviewComment: every verdict", () => {
	it.each(Object.keys(verdictText) as Verdict[])(
		"%s opens kindly, says the result, and ends with the line of its verdict and a note on who wrote it",
		(verdict) => {
			const text = verdictText[verdict];
			const comment = reviewComment(
				reportOf(verdict, [result("CODE-PUBLIC", "pass")]),
			);
			const lines = comment.split("\n");
			expect(lines[0]).toBe(intro);
			expect(comment).toContain(`**Result: ${text.label}.** ${text.summary}`);
			expect(comment).toContain(`\n\n${text.next}\n\n`);
			expect(lines.at(-2)).toBe(
				"_Drafted by shipshape 1.2.3, an independent checking tool, from the project's public links._",
			);
			expect(comment.endsWith("\n")).toBe(true);
			expect(comment.endsWith("\n\n")).toBe(false);
		},
	);

	it("is the same text every time", () => {
		const report = reportOf("needs-changes", [result("HIST-MULTI", "fail")]);
		expect(reviewComment(report)).toBe(reviewComment(report));
	});
});

describe("reviewComment: ready", () => {
	const comment = reviewComment(
		reportOf("ready", [
			result("FIELD-CODE-URL", "pass"),
			result("CODE-PUBLIC", "pass", { summary: "The repository is public." }),
			result("README-PRESENT", "pass", {
				summary: "The repository has a README (README.md).",
			}),
			result("HW-BOM", "na"),
		]),
	);

	it("names what is good in the words of the checks, and has no changes", () => {
		expect(comment).toContain(
			"**What is already good**\n\n- The repository is public.\n- The repository has a README (README.md).\n",
		);
		expect(headings(comment)).toEqual([
			"**Result: Ready.** No required rule failed, and nothing is waiting for a person to look at it.",
			"**What is already good**",
		]);
	});

	it("leaves the form-filling checks out of what is good", () => {
		expect(comment).not.toContain("A Code URL is given");
		expect(comment).not.toContain("Found for FIELD-CODE-URL");
	});

	it("tells the maker to keep the link working", () => {
		expect(comment).toContain("Keep the Playable URL working");
	});
});

describe("reviewComment: what is already good", () => {
	const passes = (count: number) =>
		Array.from({ length: count }, (_, i) =>
			result(i % 2 === 0 ? "README-PRESENT" : "CODE-PUBLIC", "pass", {
				summary: `Good thing ${i + 1}.`,
			}),
		);

	it("names up to eight and counts the rest", () => {
		const comment = reviewComment(reportOf("ready", passes(11)));
		expect(comment).toContain("- Good thing 8.\n- and 3 more checks passed\n");
		expect(comment).not.toContain("Good thing 9.");
	});

	it("names all of them when there are eight or fewer", () => {
		const comment = reviewComment(reportOf("ready", passes(8)));
		expect(comment).toContain("- Good thing 8.");
		expect(comment).not.toContain("more checks passed");
	});

	it("names a question that a person answered by the rule's title", () => {
		const comment = reviewComment(
			reportOf("ready", [
				result("HIST-STORY", "pass", {
					summary: "42 commits on 8 days. Does the history show it?",
					answer: "yes",
				}),
			]),
		);
		expect(comment).toContain(
			"- The history shows the project being built step by step.\n",
		);
		expect(comment).not.toContain("Does the history show it?");
	});

	it("has no such section when nothing passed", () => {
		expect(reviewComment(reportOf("ready", []))).not.toContain(
			"What is already good",
		);
	});
});

describe("reviewComment: needs changes", () => {
	const comment = reviewComment(
		reportOf("needs-changes", [
			result("CODE-PUBLIC", "pass", { summary: "The repository is public." }),
			result("HIST-MULTI", "fail", {
				summary: "The repository has 1 commit.",
				fix: "Commit as you go.",
			}),
			result("README-SETUP", "fail", {
				summary: "The README does not explain the setup.",
				fix: "Add an Install section.",
			}),
			result("README-TECH", "warn", {
				summary: "The README does not name the technology.",
				fix: "Add a Built with line.",
			}),
		]),
	);

	it("numbers the changes, each with its title, what was found and how to fix it", () => {
		expect(comment).toContain(
			[
				"**Changes needed**",
				"",
				"1. **The repository has several commits**",
				"   Found: The repository has 1 commit.",
				"   How to fix: Commit as you go.",
				"2. **The README explains how to set the project up**",
				"   Found: The README does not explain the setup.",
				"   How to fix: Add an Install section.",
			].join("\n"),
		);
	});

	it("lists warnings apart, as suggestions that do not block", () => {
		expect(comment).toContain(
			[
				"**Suggestions** (these do not block the project)",
				"",
				"- **The README names the technology used**",
				"  Found: The README does not name the technology.",
				"  How to fix: Add a Built with line.",
			].join("\n"),
		);
	});

	it("goes from what is good to the changes to the suggestions to the resubmission line", () => {
		expect(
			headings(comment).map((h) => h.replace(/\*\*(.+?)\*\*.*/, "$1")),
		).toEqual([
			"Result: Needs changes.",
			"What is already good",
			"Changes needed",
			"Suggestions",
		]);
		expect(comment.indexOf("Suggestions")).toBeLessThan(
			comment.indexOf("can be resubmitted"),
		);
	});

	it("says the project can be resubmitted after the changes", () => {
		expect(comment).toContain(
			"Once these are fixed, the project can be resubmitted.",
		);
	});
});

describe("reviewComment: not eligible", () => {
	const comment = reviewComment(
		reportOf("not-eligible", [
			result("ELIG-ORIGINAL", "fail", {
				summary: "A person said no.",
				answer: "no",
			}),
			result("HIST-MULTI", "fail", { summary: "The repository has 1 commit." }),
			result("ELIG-FORMAT", "fail", { summary: "A Scratch project." }),
		]),
	);

	it("puts what makes it ineligible first, under its own heading, and the rest apart", () => {
		expect(comment).toContain("**Why this cannot be accepted**");
		expect(comment).toContain("**Other changes needed**");
		const why = comment.indexOf("**Why this cannot be accepted**");
		const other = comment.indexOf("**Other changes needed**");
		expect(comment.indexOf("A Scratch project.")).toBeGreaterThan(why);
		expect(comment.indexOf("A Scratch project.")).toBeLessThan(other);
		expect(comment.indexOf("The repository has 1 commit.")).toBeGreaterThan(
			other,
		);
		expect(comment).not.toContain("**Changes needed**");
	});

	it("says what a person answered, since the summary of an answered question is the question", () => {
		const answered = reviewComment(
			reportOf("not-eligible", [
				result("ELIG-ORIGINAL", "fail", {
					summary: "Is it original? Fork of x.",
					answer: "no",
				}),
			]),
		);
		expect(answered).toContain(
			'Found: The answer was "no" to: Does the project show the submitter',
		);
		expect(answered).not.toContain("Fork of x.");
	});

	it("says it should not be resubmitted unless a spot-checker allows it", () => {
		expect(comment).toContain(
			"It should not be resubmitted unless a spot-checker allows it.",
		);
		expect(comment).not.toContain("can be resubmitted");
	});

	it("leaves out the second heading when every failure is a blocking one", () => {
		const only = reviewComment(
			reportOf("not-eligible", [result("ELIG-FORMAT", "fail")]),
		);
		expect(only).not.toContain("Other changes needed");
	});
});

describe("reviewComment: undecided", () => {
	const comment = reviewComment(
		reportOf(
			"undecided",
			[
				result("CODE-PUBLIC", "pass", { summary: "The repository is public." }),
				result("SHOT-REPRESENTS", "review", { summary: "An image loaded." }),
				result("ELIG-FORMAT", "review", {
					summary: "A link to a block-coding editor was found.",
				}),
				result("PLAY-REACHABLE", "review", {
					review: { kind: "unavailable", why: { reason: "browser-cors" } },
				}),
			],
			{
				open: [
					{ kind: "question", ruleIds: ["SHOT-REPRESENTS"] },
					{ kind: "not-implemented", ruleIds: ["HW-BOM", "HW-WIRING"] },
					{ kind: "type-unknown" },
				],
			},
		),
	);

	it("lists what a person still has to check: questions, pages that could not be read, rules with no check, an unknown type", () => {
		expect(comment).toContain(
			"**Still to check** (a person needs to confirm these)",
		);
		expect(comment).toContain(
			"- **The screenshot represents the project**: Does the image show the real project",
		);
		expect(comment).toContain(
			"it could not be read, because this browser is not allowed to read that page (the command line tool can). It needs a look by hand.",
		);
		expect(comment).toContain(
			"- This version of shipshape cannot check some rules yet: HW-BOM, HW-WIRING.",
		);
		expect(comment).toContain("The project's type could not be worked out");
	});

	it("falls back to the summary for a question the catalogue has no text for", () => {
		expect(comment).toContain(": A link to a block-coding editor was found.");
	});

	it("says how to finish the check, and does not say anything about resubmitting", () => {
		expect(comment).toContain("Answer the open questions");
		expect(comment).not.toContain("resubmitted");
	});

	it("has no changes and no suggestions", () => {
		expect(comment).not.toContain("**Changes needed**");
		expect(comment).not.toContain("**Suggestions**");
	});
});

describe("reviewComment: wording", () => {
	it("keeps text from the submission from turning into formatting", () => {
		const comment = reviewComment(
			reportOf("needs-changes", [
				result("HIST-MULTI", "fail", {
					summary:
						"Title: ![x](http://t.test/p.png) <script>alert(1)</script> **loud**",
				}),
			]),
		);
		expect(comment).not.toMatch(/(?<!\\)<script/);
		expect(comment).not.toMatch(/(?<!\\)!\[x\]/);
		expect(comment).toContain("\\*\\*loud\\*\\*");
	});

	it("never says anything about hours or money, whatever rule failed, warned or waits", () => {
		const everything = rules.flatMap((rule) =>
			rule.implementedBy === undefined
				? [
						result(rule.id, "fail", { fix: rule.fix }),
						result(rule.id, "warn", { fix: rule.fix }),
						result(rule.id, "review"),
					]
				: [],
		);
		for (const verdict of Object.keys(verdictText) as Verdict[]) {
			const comment = reviewComment(reportOf(verdict, everything));
			expect(comment).not.toMatch(timeOrMoneyWords);
		}
	});

	it("spells Hack Club exactly, in every wording the catalogue has", () => {
		const everything = rules.flatMap((rule) =>
			rule.implementedBy === undefined
				? [result(rule.id, "fail", { fix: rule.fix })]
				: [],
		);
		const comment = reviewComment(reportOf("not-eligible", everything));
		expect(comment).toContain("Hack Club");
		expect(comment.replace(/Hack Club/g, "")).not.toMatch(/hack\s*club/i);
	});
});

describe("reviewComment: a rule that read a README in another language", () => {
	const asks =
		'Reading the README yourself, does the project meet this rule: "The README explains how to set the project up"?';

	it("lists the question it asks as something still to check", () => {
		const comment = reviewComment(
			reportOf("undecided", [result("README-SETUP", "review", { asks })], {
				open: [{ kind: "question", ruleIds: ["README-SETUP"] }],
			}),
		);
		expect(comment).toContain("**Still to check**");
		expect(comment).toContain(
			`- **The README explains how to set the project up**: ${asks}`,
		);
	});

	it("says what a no was an answer to", () => {
		const comment = reviewComment(
			reportOf("needs-changes", [
				result("README-SETUP", "fail", { asks, answer: "no" }),
			]),
		);
		expect(comment).toContain(`The answer was "no" to: ${asks}`);
	});
});
