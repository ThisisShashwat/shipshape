import { describe, expect, it } from "vitest";
import { reviewComment } from "../report/comment.ts";
import { reportOf, result, timeOrMoneyWords } from "../report/test-report.ts";
import { type CommentRow, queueComments } from "./queue-comments.ts";

// Synthetic: the reports are made by hand.
const readyReport = reportOf("ready", [
	result("CODE-PUBLIC", "pass", { summary: "The repository is public." }),
]);
const changesReport = reportOf("needs-changes", [
	result("README-SETUP", "fail", {
		summary: "The README has no set-up steps.",
		fix: "Add the steps to run it.",
	}),
]);

const row = (
	n: number,
	codeUrl: string,
	report?: CommentRow["report"],
): CommentRow => ({
	row: n,
	submission: { codeUrl, playableUrl: "" },
	...(report ? { report } : {}),
});

const ready = row(1, "https://github.com/a/ready", readyReport);
const changes = row(2, "https://github.com/a/changes", changesReport);
const unchecked = row(3, "https://github.com/a/new");

describe("queueComments", () => {
	const text = queueComments([ready, changes, unchecked]);

	it("has a heading for each row with its number and Code URL, in the order given, under a count of what it holds", () => {
		expect(text.split("\n").filter((line) => line.startsWith("#"))).toEqual([
			"# Review comments",
			"## Row 1: <https://github.com/a/ready>",
			"## Row 2: <https://github.com/a/changes>",
			"## Row 3: <https://github.com/a/new>",
		]);
		expect(text).toContain(
			"3 rows: 2 with a comment, 1 not checked in this visit.",
		);
	});

	it("gives a checked row its verdict and the comment the Check page drafts for it, word for word", () => {
		expect(text).toContain(
			`## Row 1: <https://github.com/a/ready>\n\nVerdict: Ready\n\n${reviewComment(readyReport)}\n`,
		);
		expect(text).toContain(
			`## Row 2: <https://github.com/a/changes>\n\nVerdict: Needs changes\n\n${reviewComment(changesReport).trimEnd()}\n\n`,
		);
		expect(text).toContain("Add the steps to run it.");
	});

	it("says a row not checked in this visit was not, and writes no verdict and no comment for it", () => {
		const section = text.slice(text.indexOf("## Row 3"));
		expect(section).toBe(
			"## Row 3: <https://github.com/a/new>\n\nNot checked in this visit, so there is no comment. Check the rows, then download the comments again.\n",
		);
	});

	it("ends with one newline and has no run of blank lines", () => {
		expect(text.endsWith("\n")).toBe(true);
		expect(text.endsWith("\n\n")).toBe(false);
		expect(text).not.toContain("\n\n\n");
	});

	it("says nothing of hours or money", () => {
		expect(text).not.toMatch(timeOrMoneyWords);
	});

	it("counts one row in the singular, and an empty table as no rows", () => {
		expect(queueComments([ready])).toContain(
			"1 row: 1 with a comment, 0 not checked in this visit.",
		);
		expect(queueComments([])).toBe(
			"# Review comments\n\n0 rows: 0 with a comment, 0 not checked in this visit.\n",
		);
	});

	it("keeps a Code URL from the file out of the Markdown's structure: one line, no heading of its own, no formatting", () => {
		const hostile = queueComments([
			row(1, "x_y*z\n# Injected heading\n- bullet"),
			row(2, "https://example.test/a_b"),
		]);
		const headings = hostile.split("\n").filter((line) => line.startsWith("#"));
		expect(headings).toEqual([
			"# Review comments",
			"## Row 1: x\\_y\\*z # Injected heading - bullet",
			"## Row 2: <https://example.test/a_b>",
		]);
	});
});
