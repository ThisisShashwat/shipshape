// Text that came from a submission (a README title, a commit subject, a description) ends up in
// Markdown that someone pastes into a comment, or in a terminal. It must read as text there: no
// formatting, no images, no HTML, no links that were not meant, no control codes. These helpers are
// the only way a report writer puts such text into Markdown.

const web = /https?:\/\/[\w-][^\s<>`[\]]*/g;
const trailingPunctuation = /[.,;:!?'")]+$/;
const special = /[\\`*_[\]<>|~]/g;
// What a line can start with that Markdown reads as something other than text: a heading or a bullet
// (a marker and then a space or the end), a numbered item (up to nine digits, a dot or bracket, then
// a space or the end), and a rule (three or more dashes or equal signs and nothing else).
const headingOrBullet = /^(#{1,6}|[-+])(?=\s|$)/;
const numberedItem = /^(\d{1,9})([.)])(?=\s|$)/;
const rule = /^(?:-{3,}|={3,})$/;

/**
 * The text on one line, as it can be shown anywhere: whitespace runs (newlines included) become one
 * space, control characters are dropped (an escape sequence in a README must not reach a terminal),
 * and so are the characters that make text read in another direction than it is written.
 */
export function plainText(text: string): string {
	return text
		.replace(/\s+/g, " ")
		.replace(/\p{Cc}/gu, "")
		.replace(/[‪-‮⁦-⁩]/gu, "")
		.trim();
}

/** Backslash-escape every character Markdown would read as formatting. */
export function escapeInline(text: string): string {
	return text.replace(special, "\\$&");
}

/**
 * Text as plain text, except that a web address becomes an autolink, which Markdown never
 * reads as formatting inside, so an address with underscores stays whole and clickable. The first
 * character is escaped when it would start a heading, a list or a rule, so a text cannot open
 * a structure of its own where it is put.
 */
export function escapeText(text: string): string {
	const plain = plainText(text);
	let out = "";
	let from = 0;
	for (const match of plain.matchAll(web)) {
		const address = match[0].replace(trailingPunctuation, "");
		out += escapeInline(plain.slice(from, match.index));
		out += `<${address}>`;
		from = match.index + address.length;
	}
	out += escapeInline(plain.slice(from));
	return out
		.replace(headingOrBullet, "\\$1")
		.replace(numberedItem, "$1\\$2")
		.replace(rule, "\\$&");
}

/** One line: whitespace runs become one space, and a long text is cut with "...". */
export function oneLine(text: string, max: number): string {
	const line = plainText(text);
	return line.length > max ? `${line.slice(0, max - 3).trimEnd()}...` : line;
}

/** A Markdown link to an http or https address; any other address, or one that is not valid, gives the label as plain text. */
export function link(label: string, url: string): string {
	const shown = escapeInline(plainText(label));
	let href: string;
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
			return shown;
		}
		href = parsed.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
	} catch {
		return shown;
	}
	return `[${shown}](${href})`;
}

/**
 * Lines as a fenced code block, which shows them as they are. The fence is longer than any run of
 * backticks in the text, so the text cannot close it.
 */
export function fencedBlock(lines: readonly string[]): string[] {
	const longest = Math.max(
		0,
		...lines
			.flatMap((line) => line.match(/`+/g) ?? [])
			.map((run) => run.length),
	);
	const fence = "`".repeat(Math.max(3, longest + 1));
	return [fence, ...lines, fence];
}
