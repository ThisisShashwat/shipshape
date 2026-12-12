import { describe, expect, it } from "vitest";
import { rememberLong } from "./remember.ts";

/** A text over the length that is remembered (200 characters), whatever the label. */
const long = (label: string) => `${label} `.repeat(120);

/** A function that counts how often its work was done. */
function counted() {
	let calls = 0;
	const remembered = rememberLong((text: string) => {
		calls += 1;
		return text.length;
	});
	return { remembered, calls: () => calls };
}

describe("rememberLong", () => {
	it("works a long text out once and gives the same answer again", () => {
		const { remembered, calls } = counted();
		const text = long("a");
		expect(remembered(text)).toBe(text.length);
		expect(remembered(text)).toBe(text.length);
		expect(remembered(`${text}`)).toBe(text.length);
		expect(calls()).toBe(1);
	});

	it("keeps an object result as the same object, and answers a text that differs by a little afresh", () => {
		const remembered = rememberLong((text: string) => ({ text }));
		const text = long("a");
		expect(remembered(text)).toBe(remembered(text));
		expect(remembered(`${text}!`).text).toBe(`${text}!`);
		expect(remembered(text).text).toBe(text);
	});

	it("does not keep a short text", () => {
		const { remembered, calls } = counted();
		remembered("short");
		remembered("short");
		expect(calls()).toBe(2);
	});

	it("keeps the last sixteen long texts and works the oldest out again after more come", () => {
		const { remembered, calls } = counted();
		for (let i = 0; i < 16; i++) remembered(long(`text${i}`));
		expect(calls()).toBe(16);
		remembered(long("text15"));
		expect(calls()).toBe(16);
		remembered(long("text0"));
		expect(calls()).toBe(16);

		remembered(long("one more"));
		expect(calls()).toBe(17);
		remembered(long("text0"));
		expect(calls()).toBe(18);
		remembered(long("text15"));
		expect(calls()).toBe(18);
	});

	it("remembers a result that is undefined or empty", () => {
		let calls = 0;
		const remembered = rememberLong((text: string) => {
			calls += 1;
			return text === "" ? "" : undefined;
		});
		const text = long("x");
		expect(remembered(text)).toBeUndefined();
		expect(remembered(text)).toBeUndefined();
		expect(calls).toBe(1);
	});
});
