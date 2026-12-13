import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { verdictText } from "../catalogue/verdict-text.ts";
import type { Verdict } from "../model/outcome.ts";
import { plain, type Style } from "./style.ts";
import { reportOf, result, timeOrMoneyWords } from "./test-report.ts";
import { toText } from "./text.ts";

/** A style that writes its looks as tags, so a test can see what was styled. */
const tagged: Style = (looks, text) => `<${looks.join("+")}>${text}</>`;

const mixed = reportOf("needs-changes", [
	result("CODE-PUBLIC", "pass", { summary: "The repository is public." }),
	result("HIST-MULTI", "fail", {
		summary: "The repository has 1 commit.",
		fix: "Commit as you go.",
		evidence: [
			{ label: "Commits", value: "1", url: "https://github.com/a/b/commits" },
			{ label: "Subjects", value: "first\nsecond\nthird" },
		],
	}),
	result("README-TECH", "warn", { summary: "No technology named." }),
	result("SHOT-REPRESENTS", "review", { summary: "An image loaded." }),
	result("PLAY-REACHABLE", "review", {
		summary: "The site could not be asked.",
		review: { kind: "unavailable", why: { reason: "browser-cors" } },
	}),
	result("HW-BOM", "na"),
	result("HW-WIRING", "na"),
]);

const lines = (text: string) => text.split("\n");

describe("toText: the top", () => {
	const text = toText(mixed);

	it("says what tool and version, and when", () => {
		expect(lines(text)[0]).toBe(
			"shipshape 1.2.3, checked 2026-12-12 12:00 UTC",
		);
	});

	it("says what was submitted, in aligned columns", () => {
		expect(text).toContain(
			[
				"Code URL     https://github.com/someone/project",
				"Playable URL https://project.example.test/",
				"Screenshot   https://project.example.test/shot.png",
				"Description  A small project.",
				"Project type web-app (detected, high confidence)",
			].join("\n"),
		);
	});

	it.each([
		[
			"medium",
			false,
			"(detected, medium confidence; if it is wrong, set it with --type)",
		],
		[
			"low",
			false,
			"(detected, low confidence; if it is wrong, set it with --type)",
		],
		["high", false, "(detected, high confidence)"],
		["low", true, "(chosen)"],
	])(
		"says how to set the type only for a guess that could be wrong: %s confidence, chosen by the person %s",
		(confidence, overridden, shown) => {
			const text = toText(
				reportOf("ready", [], {
					types: { chosen: ["cli"], detected: ["cli"], overridden, confidence },
				}),
			);
			expect(text).toContain(`Project type cli ${shown}`);
		},
	);

	it("says a field that was not given, and an unknown type, and the request limit", () => {
		const text = toText(
			reportOf("undecided", [], {
				submission: {
					codeUrl: "https://github.com/someone/project",
					playableUrl: "https://project.example.test/",
				},
				types: {
					chosen: [],
					detected: [],
					overridden: false,
					confidence: "low",
				},
				rateLimit: { limit: 60, remaining: 7, resetAt: "2026-12-12T13:20:00Z" },
			}),
		);
		expect(text).toContain("Screenshot   not given");
		expect(text).toContain("Project type not known (choose one with --type)");
		expect(text).toContain(
			"GitHub limit 7 of 60 requests left, resets 2026-12-12 13:20 UTC",
		);
	});

	it("names the host when the limit is not GitHub's", () => {
		const text = toText(
			reportOf("undecided", [], {
				rateLimit: {
					limit: 500,
					remaining: 480,
					resetAt: "2026-12-12T13:20:00Z",
					service: "GitLab",
				},
			}),
		);
		expect(text).toContain(
			"GitLab limit 480 of 500 requests left, resets 2026-12-12 13:20 UTC",
		);
	});

	it.each(Object.keys(verdictText) as Verdict[])(
		"states the %s verdict, what it means and what happens next",
		(verdict) => {
			const words = verdictText[verdict];
			const text = toText(reportOf(verdict, [result("CODE-PUBLIC", "pass")]));
			expect(text).toContain(
				`Verdict: ${words.label}\n${words.summary} ${words.next}`,
			);
		},
	);

	it("counts the results", () => {
		expect(toText(mixed)).toContain(
			"1 failed, 1 warning, 1 waiting for a person, 1 could not be read, 1 passed, 2 not applicable",
		);
	});
});

describe("toText: the results", () => {
	const text = toText(mixed);

	it("groups them by what they need, in words, with a count, failures first", () => {
		const headings = lines(text).filter((line) =>
			/^[A-Z][a-z ]+ \(\d+\)$/.test(line),
		);
		expect(headings).toEqual([
			"Failed (1)",
			"Warnings (1)",
			"Needs a person (1)",
			"Could not be read (1)",
			"Passed (1)",
		]);
	});

	it("leaves out a group with nothing in it", () => {
		const only = toText(reportOf("ready", [result("CODE-PUBLIC", "pass")]));
		expect(only).toContain("Passed (1)");
		expect(only).not.toMatch(
			/Failed|Warnings|Needs a person|Could not be read/,
		);
	});

	it("shows a failure in full: id, title, level, what was found, the evidence and the fix", () => {
		expect(text).toContain(
			[
				"  HIST-MULTI  The repository has several commits (required)",
				"    Found: The repository has 1 commit.",
				"    Evidence:",
				"      - Commits: 1 https://github.com/a/b/commits",
				"      - Subjects: first (and 2 more lines)",
				"    Fix: Commit as you go.",
			].join("\n"),
		);
	});

	it("shows the question of a result that waits for a person", () => {
		expect(text).toContain("Question: Does the image show the real project");
	});

	it("says why a page could not be read", () => {
		expect(text).toContain(
			"Could not be read: this browser is not allowed to read that page (the command line tool can).",
		);
	});

	it("shows a pass in one line, with its summary", () => {
		expect(text).toContain("  CODE-PUBLIC  The repository is public.\n");
	});

	it("shows a pass that a person answered by its title and the answer", () => {
		const answered = toText(
			reportOf("ready", [
				result("HIST-STORY", "pass", {
					summary: "42 commits. Does it?",
					answer: "yes",
				}),
			]),
		);
		expect(answered).toContain(
			"HIST-STORY  The history shows the project being built step by step (answered yes)",
		);
	});

	it("counts the rules that did not apply", () => {
		expect(text).toContain(
			"2 rules are written for other kinds of project and were not applied (--json lists them).",
		);
	});

	it("lists why a verdict is open", () => {
		const open = toText(
			reportOf("undecided", [], {
				open: [
					{ kind: "question", ruleIds: ["CODE-FULL", "PLAY-PUBLIC"] },
					{ kind: "unavailable", ruleIds: ["PLAY-REACHABLE"] },
					{ kind: "not-implemented", ruleIds: ["HW-BOM"] },
					{ kind: "type-unknown" },
				],
			}),
		);
		expect(open).toContain("Why this is not decided yet");
		expect(open).toContain(
			"  Required rules wait for an answer: CODE-FULL, PLAY-PUBLIC.",
		);
		expect(open).toContain(
			"  Required rules could not be read here: PLAY-REACHABLE.",
		);
		expect(open).toContain("  Rules with no check yet: HW-BOM.");
		expect(open).toContain("Choose it with --type");
		expect(toText(mixed)).not.toContain("Why this is not decided yet");
	});
});

describe("toText: colour", () => {
	it("writes no colour with the plain style, and the default is plain", () => {
		expect(toText(mixed, plain)).toBe(toText(mixed));
		expect(toText(mixed)).not.toContain("\u001b");
	});

	it("styles the verdict by its meaning and each heading by its group", () => {
		const text = toText(mixed, tagged);
		expect(text).toContain("<bold+red>Verdict: Needs changes</>");
		expect(text).toContain("<bold+red>Failed (1)</>");
		expect(text).toContain("<bold+yellow>Warnings (1)</>");
		expect(text).toContain("<bold+cyan>Needs a person (1)</>");
		expect(text).toContain("<bold+green>Passed (1)</>");
		expect(toText(reportOf("ready", []), tagged)).toContain(
			"<bold+green>Verdict: Ready</>",
		);
		expect(toText(reportOf("undecided", []), tagged)).toContain(
			"<bold+yellow>Verdict: Undecided</>",
		);
	});

	it("says every status in words, so removing the styles loses nothing", () => {
		const stripped = toText(mixed, tagged).replace(/<[a-z+]*>|<\/>/g, "");
		expect(stripped).toBe(toText(mixed));
	});
});

describe("toText: text from a submission", () => {
	const esc = String.fromCharCode(0x1b);
	const bell = String.fromCharCode(0x07);
	const hostile = reportOf(
		"needs-changes",
		[
			result("HIST-MULTI", "fail", {
				summary: `Title ${esc}[31mred${esc}[0m\nsecond line`,
				evidence: [
					{
						label: `La${esc}bel`,
						value: `va${bell}lue\n${esc}]0;title${bell}`,
					},
				],
			}),
		],
		{
			submission: {
				codeUrl: "https://github.com/someone/project",
				playableUrl: "https://project.example.test/",
				description: `A ${esc}[2Jclear`,
			},
		},
	);

	it("has no control character but the line breaks, so nothing can move or recolour the terminal", () => {
		const text = toText(hostile);
		// biome-ignore lint/suspicious/noControlCharactersInRegex: that is what is being checked
		expect(text).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/);
	});

	it("keeps the words", () => {
		const text = toText(hostile);
		expect(text).toContain("Found: Title [31mred[0m second line");
		expect(text).toContain("Description  A [2Jclear");
	});

	it("shows a value that is empty as (empty)", () => {
		const text = toText(
			reportOf("needs-changes", [
				result("HIST-MULTI", "fail", {
					evidence: [{ label: "Subjects", value: " " }],
				}),
			]),
		);
		expect(text).toContain("- Subjects: (empty)");
	});
});

describe("toText: wording", () => {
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
			expect(toText(reportOf(verdict, everything))).not.toMatch(
				timeOrMoneyWords,
			);
		}
	});

	it("is the same text every time, and ends with one newline", () => {
		const once = toText(mixed);
		expect(toText(mixed)).toBe(once);
		expect(once.endsWith("\n")).toBe(true);
		expect(once.endsWith("\n\n")).toBe(false);
	});
});
