// A program's rules in the three writers, on hand-made (synthetic) reports.
import { describe, expect, it } from "vitest";
import type { Status } from "../model/outcome.ts";
import type { ProgramReport, ProgramResult } from "../model/report.ts";
import { reviewComment } from "./comment.ts";
import { toMarkdown } from "./markdown.ts";
import { reportOf, result, timeOrMoneyWords } from "./test-report.ts";
import { toText } from "./text.ts";

function packResult(
	ruleId: string,
	status: Status,
	more: Partial<ProgramResult> = {},
): ProgramResult {
	return {
		...result(ruleId, status),
		title: `Title of ${ruleId}`,
		level: "required",
		says: `Words of the page for ${ruleId}.`,
		...more,
	};
}

function programOf(results: ProgramResult[]): ProgramReport {
	const counts = { pass: 0, fail: 0, warn: 0, review: 0, na: 0 };
	for (const { status } of results) counts[status] += 1;
	return {
		id: "macondo",
		name: "Macondo",
		page: "https://program.example.test/rules",
		readOn: "2026-12-13",
		results,
		counts,
	};
}

const withProgram = programOf([
	packResult("PROG-MACONDO-1", "fail"),
	packResult("PROG-MACONDO-2", "warn", { level: "recommended" }),
	packResult("PROG-MACONDO-3", "pass"),
	packResult("PROG-MACONDO-4", "na", {
		summary: "This rule is for projects that have a KiCad PCB project.",
	}),
	packResult("PROG-MACONDO-5", "fail", {
		page: "https://program.example.test/other",
	}),
]);

const report = reportOf("needs-changes", [result("README-PRESENT", "pass")], {
	program: withProgram,
});

describe("the readable text", () => {
	const text = toText(report);

	it("puts the program's rules in a part of their own, under its name, with where they come from", () => {
		expect(text).toContain("Rules of Macondo");
		expect(text).toContain(
			"https://program.example.test/rules, read 2026-12-13",
		);
		expect(text.indexOf("Rules of Macondo")).toBeGreaterThan(
			text.indexOf("README-PRESENT"),
		);
	});

	it("shows a failed rule with its title, level, the page's words, evidence and fix", () => {
		expect(text).toContain(
			"PROG-MACONDO-1  Title of PROG-MACONDO-1 (required)",
		);
		expect(text).toContain(
			"The page says: Words of the page for PROG-MACONDO-1.",
		);
		expect(text).toContain("Fix for PROG-MACONDO-1.");
		expect(text).toContain(
			"PROG-MACONDO-2  Title of PROG-MACONDO-2 (recommended)",
		);
	});

	it("counts the program's results on their own line", () => {
		expect(text).toContain(
			"2 failed, 1 warning, 0 waiting for a person, 0 could not be read, 1 passed, 1 not applicable",
		);
	});

	it("says nothing of a program when none was chosen", () => {
		const plain = toText(reportOf("ready", [result("README-PRESENT", "pass")]));
		expect(plain).not.toContain("Rules of");
	});
});

describe("the Markdown report", () => {
	const markdown = toMarkdown(report);

	it("has a section of the program's rules after the universal ones, linked to its page", () => {
		expect(markdown).toContain("## Rules of Macondo");
		expect(markdown).toContain(
			"[Macondo's page](https://program.example.test/rules), read 2026-12-13",
		);
		expect(markdown.indexOf("## Rules of Macondo")).toBeGreaterThan(
			markdown.indexOf("## Results by area"),
		);
	});

	it("gives a rule its heading, the fix and the page's own words as its source", () => {
		expect(markdown).toContain(
			"#### Fail: Title of PROG-MACONDO-1 (`PROG-MACONDO-1`)",
		);
		expect(markdown).toContain("Required rule. Found for PROG-MACONDO-1.");
		expect(markdown).toContain(
			'Source: [Macondo\'s page](https://program.example.test/rules): "Words of the page for PROG-MACONDO-1."',
		);
		expect(markdown).toContain("**How to fix:** Fix for PROG-MACONDO-1.");
	});

	it("cites the page a rule names when it is not the program's own page", () => {
		expect(markdown).toContain(
			'Source: [Macondo\'s page](https://program.example.test/other): "Words of the page for PROG-MACONDO-5."',
		);
	});

	it("lists the passes and the rules that were not applied", () => {
		expect(markdown).toContain("- **Pass** (`PROG-MACONDO-3`)");
		expect(markdown).toContain(
			"These 1 rules are written for other kinds of project than this one, so they were not applied: `PROG-MACONDO-4`.",
		);
	});

	it("has no section when no program was chosen", () => {
		expect(
			toMarkdown(reportOf("ready", [result("README-PRESENT", "pass")])),
		).not.toContain("## Rules of");
	});
});

describe("a program that is not running", () => {
	const ended = reportOf("needs-changes", [result("README-PRESENT", "pass")], {
		program: {
			...withProgram,
			status: "ended",
			statusObserved: "2026-12-13",
		},
	});
	const unlisted = reportOf(
		"needs-changes",
		[result("README-PRESENT", "pass")],
		{
			program: {
				...withProgram,
				status: "unlisted",
				statusObserved: "2026-12-13",
			},
		},
	);
	const running = reportOf(
		"needs-changes",
		[result("README-PRESENT", "pass")],
		{
			program: {
				...withProgram,
				status: "ongoing",
				statusObserved: "2026-12-13",
			},
		},
	);

	it("is said so in the readable text, after where the rules come from and before the counts", () => {
		const text = toText(ended);
		const note = "Hack Club's list of programs shows Macondo as ended";
		expect(text).toContain(note);
		expect(text.indexOf(note)).toBeGreaterThan(text.indexOf("read 2026-12-13"));
		expect(text.indexOf(note)).toBeLessThan(
			text.indexOf("2 failed, 1 warning"),
		);
		expect(toText(unlisted)).toContain(
			"Macondo is not in Hack Club's list of programs (as of 2026-12-13)",
		);
	});

	it("is said so in the Markdown report, in the section's own paragraph", () => {
		const markdown = toMarkdown(ended);
		expect(markdown).toContain(
			"Hack Club's list of programs shows Macondo as ended (as of 2026-12-13). Its rules stay, for a late review or a copy of a project, but more submissions are not expected.",
		);
		expect(markdown.indexOf("shows Macondo as ended")).toBeGreaterThan(
			markdown.indexOf("## Rules of Macondo"),
		);
		expect(toMarkdown(unlisted)).toContain(
			"Macondo is not in Hack Club's list of programs (as of 2026-12-13)",
		);
	});

	it("says nothing for a running program, a pack with no status, or none chosen", () => {
		for (const written of [
			toText(running),
			toMarkdown(running),
			toText(report),
			toMarkdown(report),
			toText(reportOf("ready", [result("README-PRESENT", "pass")])),
		]) {
			expect(written).not.toContain("Hack Club's list of programs");
		}
	});

	it("keeps the program's name from adding formatting or control codes to the note", () => {
		const odd = reportOf("needs-changes", [result("README-PRESENT", "pass")], {
			program: {
				...withProgram,
				name: "Mac*ondo\u001b[31m",
				status: "ended",
				statusObserved: "2026-12-13",
			},
		});
		expect(toMarkdown(odd)).toContain("shows Mac\\*ondo\\[31m as ended");
		expect(toText(odd)).not.toContain("\u001b");
	});
});

describe("a running program that ends soon", () => {
	const running = {
		...withProgram,
		name: "Torque",
		status: "ongoing",
		statusObserved: "2026-12-16",
		endDate: "2026-12-30",
	} as const;
	const made = (program: ProgramReport, generatedAt: string) =>
		reportOf("needs-changes", [result("README-PRESENT", "pass")], {
			program,
			generatedAt,
		});
	const sentence =
		"Hack Club's list of programs gives Torque's end date as 2026-12-30 (as of 2026-12-16). That is in 14 days.";

	it("is said in the readable text, after where the rules come from and before the counts", () => {
		const text = toText(made(running, "2026-12-16T10:00:00.000Z"));
		expect(text).toContain(sentence);
		expect(text.indexOf(sentence)).toBeGreaterThan(
			text.indexOf("read 2026-12-13"),
		);
		expect(text.indexOf(sentence)).toBeLessThan(
			text.indexOf("2 failed, 1 warning"),
		);
	});

	it("is said in the Markdown report, in the section's own paragraph", () => {
		const markdown = toMarkdown(made(running, "2026-12-16T10:00:00.000Z"));
		expect(markdown).toContain(sentence);
		expect(markdown.indexOf(sentence)).toBeGreaterThan(
			markdown.indexOf("## Rules of Torque"),
		);
	});

	it("is counted from the day the report was made, so a saved report says the same later", () => {
		const earlier = toText(made(running, "2026-12-01T10:00:00.000Z"));
		expect(earlier).toContain("That is in 29 days.");
		expect(toMarkdown(made(running, "2026-12-30T10:00:00.000Z"))).toContain(
			"That is today.",
		);
	});

	it("says the date has passed when the check is made after it", () => {
		const late = made(running, "2027-01-03T10:00:00.000Z");
		expect(toText(late)).toContain("which has passed");
		expect(toMarkdown(late)).toContain("it may no longer take submissions");
	});

	it("says nothing when the end date is more than sixty days off or the list has none", () => {
		const far = made(
			{ ...running, endDate: "2027-02-28" },
			"2026-12-16T10:00:00.000Z",
		);
		const { endDate, ...none } = running;
		const open = made(none, "2026-12-16T10:00:00.000Z");
		for (const written of [
			toText(far),
			toMarkdown(far),
			toText(open),
			toMarkdown(open),
		]) {
			expect(written).not.toContain("end date");
		}
	});
});

describe("a rule of the pack that asks a question", () => {
	const waiting = packResult("PROG-MACONDO-6", "review", {
		summary: "No BOM.csv was found. parts.csv is a CSV file.",
		asks: "Is parts.csv the bill of materials?",
	});
	const answeredNo = packResult("PROG-MACONDO-7", "fail", {
		summary: "No steps.step was found. model.zip is a zip.",
		asks: "Is the STEP file in model.zip?",
		answer: "no",
	});
	const asking = reportOf("needs-changes", [result("README-PRESENT", "pass")], {
		program: programOf([waiting, answeredNo]),
	});

	it("is put to the reader in the readable text and the Markdown report, after what was found", () => {
		for (const written of [toText(asking), toMarkdown(asking)]) {
			expect(written).toContain(
				"No BOM.csv was found. parts.csv is a CSV file.",
			);
			expect(written).toContain(
				"Question: Is parts.csv the bill of materials?",
			);
		}
	});

	it("is listed in the review comment as something still to check", () => {
		const comment = reviewComment(asking);
		expect(comment).toContain("**Still to check**");
		expect(comment).toContain(
			"**Title of PROG-MACONDO-6 (rule of Macondo)**: Is parts.csv the bill of materials?",
		);
	});

	it("says in the review comment what a 'no' was an answer to", () => {
		expect(reviewComment(asking)).toContain(
			'The answer was "no" to: Is the STEP file in model.zip?',
		);
	});
});

describe("the review comment", () => {
	const comment = reviewComment(report);

	it("says the project was checked against the program's rules too", () => {
		expect(comment).toContain(
			"checked against the Hack Club project submission guidelines and the rules of Macondo.",
		);
	});

	it("lists a failed rule of the pack among the changes needed, naming the program, with how to fix it", () => {
		expect(comment).toContain("**Changes needed**");
		expect(comment).toContain("**Title of PROG-MACONDO-1 (rule of Macondo)**");
		expect(comment).toContain("How to fix: Fix for PROG-MACONDO-1.");
	});

	it("lists a warning of the pack among the suggestions and a pass among what is good", () => {
		expect(comment).toContain("**Title of PROG-MACONDO-2 (rule of Macondo)**");
		expect(comment).toContain("Found for PROG-MACONDO-3.");
	});

	it("keeps to the kind of words the comment already keeps to", () => {
		expect(comment).not.toMatch(timeOrMoneyWords);
	});

	it("does not mention a program when none was chosen", () => {
		const plain = reviewComment(
			reportOf("ready", [result("README-PRESENT", "pass")]),
		);
		expect(plain).toContain("project submission guidelines.");
		expect(plain).not.toContain("rule of");
	});
});
