import { describe, expect, it } from "vitest";
import { oneLine, plainText } from "./plain-text.ts";

// Invisible characters are built from their code points, so none sits in this file as itself.
const char = (...codes: number[]) => String.fromCodePoint(...codes);
const esc = char(0x1b);
const bell = char(0x07);
const nul = char(0);
const csi = char(0x9b);
const noBreakSpace = char(0xa0);
const emSpace = char(0x2003);
const rightToLeftOverride = char(0x202e);
const leftToRightIsolate = char(0x2066);
const popIsolate = char(0x2069);
const rightToLeftMark = char(0x200f);

describe("plainText", () => {
	it("joins lines and squeezes every kind of whitespace into one space", () => {
		expect(plainText(`  a \r\n\n b\t${noBreakSpace}c${emSpace}d  `)).toBe(
			"a b c d",
		);
	});

	it("drops control characters, so an escape sequence cannot reach a terminal", () => {
		expect(plainText(`a${esc}[31mred${esc}[0m${bell} b${nul}`)).toBe(
			"a[31mred[0m b",
		);
		expect(plainText(`${csi}31m`)).toBe("31m");
	});

	it("drops the characters that make text read in another direction", () => {
		expect(
			plainText(
				`a${rightToLeftOverride}b${leftToRightIsolate}c${popIsolate}${rightToLeftMark}d`,
			),
		).toBe("abcd");
	});

	it("keeps text in other scripts, emoji and joined emoji whole", () => {
		const family = char(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467);
		expect(plainText(`中文 العربية ${char(0x1f680)} ${family}`)).toBe(
			`中文 العربية ${char(0x1f680)} ${family}`,
		);
	});

	it("gives an empty text for nothing but whitespace and control characters", () => {
		expect(plainText(` \n${esc}\t `)).toBe("");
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

	it("drops control characters before it counts", () => {
		expect(oneLine(`${esc}${esc}12345`, 5)).toBe("12345");
	});
});
