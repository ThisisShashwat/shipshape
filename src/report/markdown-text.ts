// Text that came from a submission (a README title, a commit subject, a description) ends up in
// Markdown that someone pastes into a comment. It must read as text there: no formatting, no
// images, no HTML, no links that were not meant. These helpers are the only way a report writer
// puts such text into Markdown.

const web = /https?:\/\/[\w-][^\s<>`[\]]*/g;
const trailingPunctuation = /[.,;:!?'")]+$/;
const special = /[\\`*_[\]<>|~]/g;

/** Backslash-escape every character Markdown would read as formatting. */
export function escapeInline(text: string): string {
	return text.replace(special, "\\$&");
}

/**
 * Text as plain text, except that a web address becomes an autolink, which Markdown never
 * reads as formatting inside, so an address with underscores stays whole and clickable.
 */
export function escapeText(text: string): string {
	let out = "";
	let from = 0;
	for (const match of text.matchAll(web)) {
		const address = match[0].replace(trailingPunctuation, "");
		out += escapeInline(text.slice(from, match.index));
		out += `<${address}>`;
		from = match.index + address.length;
	}
	return out + escapeInline(text.slice(from));
}

/** One line: whitespace runs become one space, and a long text is cut with "...". */
export function oneLine(text: string, max: number): string {
	const line = text.replace(/\s+/g, " ").trim();
	return line.length > max ? `${line.slice(0, max - 3).trimEnd()}...` : line;
}

/** A Markdown link to an http or https address; any other address, or one that is not valid, gives the label as plain text. */
export function link(label: string, url: string): string {
	let href: string;
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
			return escapeInline(label);
		}
		href = parsed.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
	} catch {
		return escapeInline(label);
	}
	return `[${escapeInline(label)}](${href})`;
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
