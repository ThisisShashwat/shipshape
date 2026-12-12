import { describe, expect, it } from "vitest";
import { fromBase64, toBase64 } from "./base64.ts";

describe("base64", () => {
	it("round-trips every byte value", () => {
		const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
		expect(fromBase64(toBase64(bytes))).toEqual(bytes);
	});

	it("round-trips a file longer than one piece (the high bytes of a zip included)", () => {
		const bytes = Uint8Array.from(
			{ length: 0x8000 * 3 + 17 },
			(_, index) => (index * 31) % 256,
		);
		expect(fromBase64(toBase64(bytes))).toEqual(bytes);
	});

	it("writes the usual text, and nothing for no bytes", () => {
		expect(toBase64(Uint8Array.from([0x50, 0x4b, 0x03, 0x04]))).toBe(
			"UEsDBA==",
		);
		expect(toBase64(new Uint8Array())).toBe("");
		expect(fromBase64("")).toEqual(new Uint8Array());
	});

	it("says text that is not base64 is not", () => {
		expect(fromBase64("not base64!")).toBeUndefined();
	});
});
