// The short table of named character references (html-entity-tree.ts) against the standard's, which
// the build replaces in the HTML parser. The standard's table is loaded by Node itself, so that
// this build step does not touch it, and both are read by the parser's own decoder.

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	entities,
	htmlDecodeTree,
	withoutSemicolon,
} from "./html-entity-tree.ts";
import { readHtml } from "./readme-html.ts";

type Decoding = {
	EntityDecoder: new (
		tree: Uint16Array,
		emit: (codePoint: number) => void,
	) => {
		startEntity(mode: number): void;
		write(input: string, offset: number): number;
		end(): number;
	};
	DecodingMode: { Legacy: number; Strict: number; Attribute: number };
};

const nodeRequire = createRequire(import.meta.url);
const decoderPath = createRequire(nodeRequire.resolve("htmlparser2")).resolve(
	"entities/decode",
);
const { EntityDecoder, DecodingMode } = nodeRequire(decoderPath) as Decoding;
const standardTree = nodeRequire(
	join(dirname(decoderPath), "generated", "decode-data-html.js"),
).htmlDecodeTree as Uint16Array;

/** The text with its references decoded with a table, the way the tokenizer asks the decoder. */
function decode(tree: Uint16Array, text: string, mode: number): string {
	let out = "";
	let at = 0;
	for (;;) {
		const amp = text.indexOf("&", at);
		if (amp < 0) return out + text.slice(at);
		out += text.slice(at, amp);
		let emitted = "";
		const decoder = new EntityDecoder(tree, (codePoint) => {
			emitted += String.fromCodePoint(codePoint);
		});
		decoder.startEntity(mode);
		let consumed = decoder.write(text, amp + 1);
		if (consumed < 0) consumed = decoder.end();
		if (consumed > 0) {
			out += emitted;
			at = amp + consumed;
		} else {
			out += "&";
			at = amp + 1;
		}
	}
}

const modes = [
	["text", DecodingMode.Legacy],
	["attribute", DecodingMode.Attribute],
	["strict", DecodingMode.Strict],
] as const;

const names = Object.keys(entities);

describe("the short table of named references", () => {
	it("is a small piece of the standard's table", () => {
		expect(names.length).toBeGreaterThan(40);
		expect(htmlDecodeTree.length).toBeLessThan(2000);
		expect(standardTree.length).toBeGreaterThan(10_000);
	});

	it.each(modes)(
		"reads each of its names as the standard's table does, in %s, with its semicolon",
		(_name, mode) => {
			for (const name of names) {
				const text = `a&${name};b`;
				const read = decode(htmlDecodeTree, text, mode);
				expect(read, name).toBe(decode(standardTree, text, mode));
				expect(read, name).toBe(`a${entities[name]}b`);
			}
		},
	);

	it.each(modes)(
		"reads a name with no semicolon as the standard's table does, in %s, whether or not HTML allows it",
		(_name, mode) => {
			for (const name of names) {
				for (const after of [" ", "x", "=", "<", "1", "", "&amp;"]) {
					const text = `a&${name}${after}`;
					expect(decode(htmlDecodeTree, text, mode), text).toBe(
						decode(standardTree, text, mode),
					);
				}
			}
		},
	);

	it("allows no semicolon for exactly the names HTML calls legacy, and requires it for the rest", () => {
		for (const name of names) {
			const bare = decode(htmlDecodeTree, `&${name} `, DecodingMode.Legacy);
			expect(bare === `${entities[name]} `, name).toBe(
				withoutSemicolon.has(name),
			);
		}
	});

	it("reads a name that is the start of another (star and starf) and stops at a name it does not know", () => {
		for (const text of [
			"&star;",
			"&starf;",
			"&starfx;",
			"&star",
			"&sta;",
			"&starx;",
		]) {
			for (const [, mode] of modes) {
				expect(decode(htmlDecodeTree, text, mode), text).toBe(
					decode(standardTree, text, mode),
				);
			}
		}
	});

	it("reads each name cut short at every length, or with a letter added, as the standard's table does", () => {
		for (const name of names) {
			for (let length = 1; length <= name.length + 1; length += 1) {
				const text = `&${`${name}z`.slice(0, length)}`;
				for (const [, mode] of modes) {
					expect(decode(htmlDecodeTree, text, mode), text).toBe(
						decode(standardTree, text, mode),
					);
				}
			}
		}
	});

	it("leaves a name it does not know as it was written, which is what the standard does for a name it has none of", () => {
		for (const text of [
			"&alpha;",
			"&rightarrow;",
			"&frac12;",
			"&Omega;",
			"&notit;",
		]) {
			expect(decode(htmlDecodeTree, text, DecodingMode.Legacy), text).toBe(
				text,
			);
		}
		// the standard's table has them, which is what the short one gives up
		expect(decode(standardTree, "&alpha;", DecodingMode.Legacy)).toBe("α");
	});

	it("holds every name that the README corpora of the project used outside the six everyone knows", () => {
		for (const name of [
			"middot",
			"bull",
			"ensp",
			"rsaquo",
			"emsp",
			"mdash",
			"ndash",
			"rsquo",
			"thinsp",
			"times",
			"rarr",
			"ldquo",
			"rdquo",
		]) {
			expect(names, name).toContain(name);
		}
	});
});

describe("the HTML reader with the short table", () => {
	it("decodes the names in the table in the text and in the attributes of an element", () => {
		const read = readHtml(
			'<p>&copy; 2026 &mdash; made with &hearts; &amp; care</p><a href="https://example.com/?a=1&amp;b=2" >x</a>',
		);
		expect(read.pieces[0]).toEqual({
			kind: "text",
			text: "© 2026 — made with ♥ & care",
		});
		expect(read.links[0]?.url).toBe("https://example.com/?a=1&b=2");
	});

	it("decodes numeric references as before, and leaves a name it does not know as written", () => {
		const read = readHtml("<p>&#169; &#x2014; &alpha; &frac12;</p>");
		expect(read.pieces).toEqual([
			{ kind: "text", text: "© — &alpha; &frac12;" },
		]);
	});
});
