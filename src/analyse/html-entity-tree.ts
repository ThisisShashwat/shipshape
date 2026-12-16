/**
 * The table of named character references that the HTML reader knows: the few that READMEs and pages
 * really use (of 3,778 READMEs, 30 had a reference beyond `&amp; &lt; &gt; &quot; &apos; &nbsp;`, and
 * between them used 13 names, all below), not the 2,231 of the HTML standard, which are 13 kB of the
 * engine file. A name that is not here stays as it was written (`&hearts;` reads as `&hearts;`),
 * which is what a reader of the standard does with a name it does not know. Numeric references
 * (`&#169;`, `&#xA9;`) are decoded by the parser as before.
 *
 * `htmlparser2` reads these in the form of a packed trie (`entities`' `htmlDecodeTree`); the build
 * puts this table in place of the standard's (vite.entities.ts), so the parser, its tests and its
 * behaviour for the names below are unchanged.
 */
export const entities: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	copy: "©",
	reg: "®",
	trade: "™",
	hellip: "…",
	mdash: "—",
	ndash: "–",
	middot: "·",
	bull: "•",
	rarr: "→",
	larr: "←",
	uarr: "↑",
	darr: "↓",
	harr: "↔",
	laquo: "«",
	raquo: "»",
	lsaquo: "‹",
	rsaquo: "›",
	lsquo: "‘",
	rsquo: "’",
	ldquo: "“",
	rdquo: "”",
	sbquo: "‚",
	bdquo: "„",
	times: "×",
	divide: "÷",
	plusmn: "±",
	deg: "°",
	micro: "µ",
	para: "¶",
	sect: "§",
	euro: "€",
	pound: "£",
	yen: "¥",
	cent: "¢",
	ensp: " ",
	emsp: " ",
	thinsp: " ",
	zwj: "‍",
	zwnj: "‌",
	shy: "­",
	lrm: "‎",
	rlm: "‏",
	hearts: "♥",
	check: "✓",
	cross: "✗",
	star: "☆",
	starf: "★",
};

/** The names that HTML also reads with no semicolon (`&copy 2026`), as its legacy names. */
export const withoutSemicolon = new Set(
	"amp lt gt quot nbsp copy reg middot laquo raquo times divide plusmn deg micro para sect pound yen cent shy".split(
		" ",
	),
);

type Node = { text?: string; legacy: boolean; next: Map<number, Node> };

const newNode = (): Node => ({ legacy: false, next: new Map() });

function trieOf(): Node {
	const root = newNode();
	for (const [name, text] of Object.entries(entities)) {
		let node = root;
		for (const letter of name) {
			const code = letter.charCodeAt(0);
			node.next.set(code, node.next.get(code) ?? newNode());
			node = node.next.get(code) as Node;
		}
		node.text = text;
		node.legacy = withoutSemicolon.has(name);
	}
	return root;
}

/**
 * The trie as `entities` packs it (see its `bin-trie-flags`): a node is a header word, the value (in
 * the header when it fits 13 bits and the node has no branches, else in the next word), the sorted
 * letters of its branches two to a word, one pointer a branch (counted from the end of the pointers)
 * and then its branches' nodes. Bits 15 to 14 of the header say how many words the value takes (1:
 * inline, 2: one more word), bit 13 that a semicolon is required, bits 12 to 7 the number of
 * branches. Every node is a dictionary, the one layout that needs no special case.
 */
function pack(node: Node, out: number[]): void {
	const letters = [...node.next.keys()].sort((a, b) => a - b);
	const code = node.text?.charCodeAt(0) ?? 0;
	const inline =
		node.text !== undefined && letters.length === 0 && code <= 0x1fff;
	const header = out.length;
	out.push(0);
	if (node.text !== undefined && !inline) out.push(code);
	for (let at = 0; at < letters.length; at += 2) {
		out.push((letters[at] ?? 0) | ((letters[at + 1] ?? 0) << 8));
	}
	const pointers = out.length;
	out.push(...letters.map(() => 0));
	const end = out.length;
	letters.forEach((letter, at) => {
		out[pointers + at] = out.length - end;
		pack(node.next.get(letter) as Node, out);
	});
	const length = node.text === undefined ? 0 : inline ? 1 : 2;
	const strict = node.text !== undefined && !node.legacy ? 1 << 13 : 0;
	out[header] = inline
		? (1 << 14) | strict | code
		: (length << 14) | strict | (letters.length << 7);
}

export const htmlDecodeTree: Uint16Array = (() => {
	const out: number[] = [];
	pack(trieOf(), out);
	return new Uint16Array(out);
})();
