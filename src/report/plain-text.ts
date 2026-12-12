// Text that came from a submission (a README title, a commit subject, a description) is shown in
// a terminal as well as in Markdown. These helpers make it safe to show anywhere.

/**
 * The text on one line, as it can be shown anywhere: whitespace runs (newlines included) become one
 * space, control characters are dropped (an escape sequence in a README must not reach a terminal),
 * and so are the characters that make text read in another direction than it is written
 * (`Bidi_Control`: the overrides and isolates, and the direction marks).
 */
export function plainText(text: string): string {
	return text
		.replace(/\s+/g, " ")
		.replace(/[\p{Cc}\p{Bidi_C}]/gu, "")
		.trim();
}

/** One line: whitespace runs become one space, and a long text is cut with "...". */
export function oneLine(text: string, max: number): string {
	const line = plainText(text);
	return line.length > max ? `${line.slice(0, max - 3).trimEnd()}...` : line;
}
