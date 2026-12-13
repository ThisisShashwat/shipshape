// A requirements.txt written by PowerShell (`pip freeze > requirements.txt`) is UTF-16: the packages
// in it are found through the same decoding every read of a file uses. The text here is synthetic.
import { describe, expect, it } from "vitest";
import { declaredPackages } from "../analyse/dependencies.ts";
import { bodyOf } from "../fetch/transport.ts";

/** The text as the UTF-16 little-endian bytes PowerShell writes, with the byte order mark. */
function powershell(text: string): Uint8Array {
	const bytes = new Uint8Array(2 + text.length * 2);
	bytes.set([0xff, 0xfe]);
	for (let at = 0; at < text.length; at += 1) {
		bytes.set(
			[text.charCodeAt(at) & 0xff, text.charCodeAt(at) >> 8],
			2 + at * 2,
		);
	}
	return bytes;
}

describe("a requirements.txt saved as UTF-16", () => {
	it("gives the same packages as the same file saved as UTF-8", () => {
		const list = "Flask==3.1.2\r\nrequests>=2.0\r\nbetter_profanity==0.7.0\r\n";
		const read = (bytes: Uint8Array) =>
			declaredPackages({
				"requirements.txt": {
					ok: true,
					text: bodyOf(bytes, {}).body,
					truncated: false,
				},
			});
		expect(read(powershell(list))).toEqual([
			"flask",
			"requests",
			"better_profanity",
		]);
		expect(read(new TextEncoder().encode(list))).toEqual(
			read(powershell(list)),
		);
	});
});
