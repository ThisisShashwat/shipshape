import { describe, expect, it } from "vitest";
import {
	escapeInline,
	escapeText,
	fencedBlock,
	link,
	oneLine,
	plainText,
} from "./markdown-text.ts";

describe("escapeInline", () => {
	it.each([
		["plain words stay as they are", "plain words stay as they are"],
		["**bold** and _italic_", "\\*\\*bold\\*\\* and \\_italic\\_"],
		["[a link](http://x.test)", "\\[a link\\](http://x.test)"],
		["![tracker](http://x.test/p.png)", "!\\[tracker\\](http://x.test/p.png)"],
		["<script>alert(1)</script>", "\\<script\\>alert(1)\\</script\\>"],
		["a `code` span", "a \\`code\\` span"],
		["a | b", "a \\| b"],
		["back\\slash", "back\\\\slash"],
		["~~struck~~", "\\~\\~struck\\~\\~"],
	])("%s", (text, escaped) => {
		expect(escapeInline(text)).toBe(escaped);
	});
});

describe("escapeText", () => {
	it("makes a web address an autolink, so underscores inside it do not turn into formatting", () => {
		expect(escapeText("see https://example.test/a_b_c/d for more")).toBe(
			"see <https://example.test/a_b_c/d> for more",
		);
	});

	it("keeps the punctuation after an address outside the link", () => {
		expect(escapeText("Open https://example.test/x.")).toBe(
			"Open <https://example.test/x>.",
		);
		expect(escapeText("(https://example.test/x), then")).toBe(
			"(<https://example.test/x>), then",
		);
	});

	it("escapes the text around several addresses", () => {
		expect(escapeText("*a* http://x.test _b_ https://y.test")).toBe(
			"\\*a\\* <http://x.test> \\_b\\_ <https://y.test>",
		);
	});

	it("does not turn an address that carries markup into a way out of the link", () => {
		expect(escapeText("https://x.test/a><img src=x>")).toBe(
			"<https://x.test/a>\\>\\<img src=x\\>",
		);
	});

	it("leaves text without an address to escapeInline", () => {
		expect(escapeText("a_b *c*")).toBe(escapeInline("a_b *c*"));
	});
});

describe("plainText", () => {
	it("joins lines and squeezes every kind of whitespace into one space", () => {
		expect(plainText("  a \r\n\n b\t c d  ")).toBe("a b c d");
	});

	it("drops control characters, so an escape sequence cannot reach a terminal", () => {
		expect(plainText("a\u001b[31mred\u001b[0m\u0007 b\u0000")).toBe(
			"a[31mred[0m b",
		);
		expect(plainText("\u009b31m")).toBe("31m");
	});

	it("drops the characters that make text read in another direction", () => {
		expect(plainText("a‮b⁦c⁩")).toBe("abc");
	});

	it("keeps text in other scripts, emoji and joined emoji whole", () => {
		expect(plainText("中文 🚀 👨‍👩‍👧")).toBe("中文 🚀 👨‍👩‍👧");
	});
});

describe("escapeText: structure", () => {
	it.each([
		["# a heading", "\\# a heading"],
		["- a list item", "\\- a list item"],
		["+ a list item", "\\+ a list item"],
		["## a second-level heading", "\\## a second-level heading"],
		["-", "\\-"],
		["---", "\\---"],
		["=====", "\\====="],
		["1. a numbered item", "1\\. a numbered item"],
		["1.", "1\\."],
		["12) a numbered item", "12\\) a numbered item"],
		["> a quote", "\\> a quote"],
	])("%s cannot start a structure", (text, escaped) => {
		expect(escapeText(text)).toBe(escaped);
	});

	it("does not let a newline start one either", () => {
		expect(escapeText("first\n## second\n- third")).toBe(
			"first ## second - third",
		);
	});

	it("leaves a number, a dash or a hash alone where it starts nothing", () => {
		expect(escapeText("see 1. above - and # here")).toBe(
			"see 1. above - and # here",
		);
		expect(escapeText("0.1 seconds")).toBe("0.1 seconds");
		expect(escapeText("--help shows usage")).toBe("--help shows usage");
		expect(escapeText("#hashtag")).toBe("#hashtag");
		expect(escapeText("2026-12-12")).toBe("2026-12-12");
		expect(escapeText("-5 degrees")).toBe("-5 degrees");
		expect(escapeText("--- a dash line with words")).toBe(
			"--- a dash line with words",
		);
	});

	it("drops control characters from the text of a submission", () => {
		expect(escapeText("a\u001b]0;pwned\u0007b")).toBe("a\\]0;pwnedb");
	});
});

describe("oneLine", () => {
	it("joins lines and squeezes spaces", () => {
		expect(oneLine("  a \n\n b\t c  ", 50)).toBe("a b c");
	});

	it("cuts a long text with three dots, within the limit", () => {
		const cut = oneLine("word ".repeat(100), 20);
		expect(cut.length).toBeLessThanOrEqual(20);
		expect(cut.endsWith("...")).toBe(true);
	});

	it("leaves a text of exactly the limit alone", () => {
		expect(oneLine("12345", 5)).toBe("12345");
	});
});

describe("link", () => {
	it("writes a link with an escaped label", () => {
		expect(link("a [b]", "https://example.test/x")).toBe(
			"[a \\[b\\]](https://example.test/x)",
		);
	});

	it("keeps brackets and parentheses in an address from ending the link early", () => {
		expect(link("f", "https://example.test/a_(b)")).toBe(
			"[f](https://example.test/a_%28b%29)",
		);
	});

	it.each([
		"javascript:alert(1)",
		"data:text/html,<b>x</b>",
		"file:///etc/passwd",
		"not an address",
		"",
	])("gives the label alone for %j", (url) => {
		expect(link("label", url)).toBe("label");
	});
});

describe("fencedBlock", () => {
	it("wraps lines in three backticks", () => {
		expect(fencedBlock(["a", "b"])).toEqual(["```", "a", "b", "```"]);
	});

	it("uses a fence longer than any run of backticks inside, so the text cannot close it", () => {
		expect(fencedBlock(["x ```` y", "``"])).toEqual([
			"`````",
			"x ```` y",
			"``",
			"`````",
		]);
	});

	it("wraps no lines in an empty block", () => {
		expect(fencedBlock([])).toEqual(["```", "```"]);
	});
});
