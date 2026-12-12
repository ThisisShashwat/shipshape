import { describe, expect, it } from "vitest";
import type { Evidence } from "../model/outcome.ts";
import { evidenceLines } from "./evidence.ts";

// Synthetic evidence: hand-made, not recorded.
const source = {
	label: "GitHub repository",
	url: "https://github.com/a/b",
	readAt: "2026-12-12T12:00:00.000Z",
};

describe("evidenceLines", () => {
	it("writes a label and a value as one list item", () => {
		expect(evidenceLines([{ label: "Commits", value: "42" }])).toEqual([
			"- Commits: 42",
		]);
	});

	it("makes the value the text of a link when the evidence has an address", () => {
		expect(
			evidenceLines([
				{ label: "Repository", value: "a/b", url: "https://github.com/a/b" },
			]),
		).toEqual(["- Repository: [a/b](https://github.com/a/b)"]);
	});

	it("says where and when it was read, linking the source when the value does not link", () => {
		expect(
			evidenceLines([{ label: "Visibility", value: "public", source }]),
		).toEqual([
			"- Visibility: public ([GitHub repository](https://github.com/a/b), read 2026-12-12 12:00 UTC)",
		]);
	});

	it("does not link the same page twice when the value links to it", () => {
		expect(
			evidenceLines([
				{ label: "Repository", value: "a/b", url: source.url, source },
			]),
		).toEqual([
			"- Repository: [a/b](https://github.com/a/b) (GitHub repository, read 2026-12-12 12:00 UTC)",
		]);
	});

	it("shows a value that is a web address as that address, with the evidence's own link beside it, never as the text of a link to somewhere else", () => {
		expect(
			evidenceLines([
				{
					label: "Playable URL",
					value: "https://app.test/play",
					url: "https://github.com/a/b#readme",
					source: { ...source, label: "README" },
				},
			]),
		).toEqual([
			"- Playable URL: <https://app.test/play> ([link](https://github.com/a/b#readme); README, read 2026-12-12 12:00 UTC)",
		]);
	});

	it("shows a value that is the evidence's own address once", () => {
		expect(
			evidenceLines([
				{
					label: "Code URL",
					value: "https://github.com/a/b",
					url: "https://github.com/a/b",
				},
			]),
		).toEqual(["- Code URL: <https://github.com/a/b>"]);
	});

	it("shows an empty value as (empty), not as nothing", () => {
		expect(evidenceLines([{ label: "Topics", value: "  " }])).toEqual([
			"- Topics: (empty)",
		]);
	});

	it("keeps text from the submission from turning into formatting", () => {
		const [line] = evidenceLines([
			{
				label: "README title",
				value: "![x](http://t.test/p.png) <b>hi</b> *a*",
			},
		]);
		expect(line).toBe(
			"- README title: !\\[x\\](<http://t.test/p.png>) \\<b\\>hi\\</b\\> \\*a\\*",
		);
	});

	it("cuts a long value at 300 characters", () => {
		const [line] = evidenceLines([{ label: "Text", value: "x".repeat(1000) }]);
		expect(line).toBe(`- Text: ${"x".repeat(297)}...`);
	});

	it("shows a value of several lines as a code block under its label", () => {
		expect(
			evidenceLines([
				{ label: "Run commands", value: "npm install\nnpm start\n" },
			]),
		).toEqual([
			"- Run commands:",
			"  ```",
			"  npm install",
			"  npm start",
			"  ```",
		]);
	});

	it("shows the first eight lines of a long value, each cut, and counts the rest", () => {
		const value = Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join(
			"\n",
		);
		const lines = evidenceLines([{ label: "Files", value }]);
		expect(lines.slice(0, 3)).toEqual(["- Files:", "  ```", "  line 1"]);
		expect(lines).toContain("  line 8");
		expect(lines).not.toContain("  line 9");
		expect(lines.at(-1)).toBe("  (4 more lines not shown)");
	});

	it("cannot be closed early by backticks in a line", () => {
		const lines = evidenceLines([
			{ label: "Commands", value: "echo ````\nls" },
		]);
		expect(lines).toEqual([
			"- Commands:",
			"  `````",
			"  echo ````",
			"  ls",
			"  `````",
		]);
	});

	it("links the label of a value of several lines, and notes the source after it", () => {
		const item: Evidence = {
			label: "Files",
			value: "a\nb",
			url: "https://github.com/a/b/tree/main",
			source,
		};
		expect(evidenceLines([item])[0]).toBe(
			"- [Files](https://github.com/a/b/tree/main) (GitHub repository, read 2026-12-12 12:00 UTC):",
		);
	});

	it("writes nothing for no evidence", () => {
		expect(evidenceLines([])).toEqual([]);
	});
});
