import { utcTime } from "../catalogue/why-text.ts";
import type { Evidence } from "../model/outcome.ts";
import { escapeText, fencedBlock, link } from "./markdown-text.ts";
import { oneLine } from "./plain-text.ts";

const labelLimit = 120;
const valueLimit = 300;
/** A value of several lines (run commands, a list of files) shows this many lines, each cut at `lineLimit`. */
const lineCount = 8;
const lineLimit = 200;

const holdsAddress = (text: string) => /https?:\/\//.test(text);

/**
 * A value that is itself a web address is shown as that address, never as the text of a link to
 * somewhere else; the evidence's own address then goes into the note after it, unless the value is it.
 */
function separateLink(item: Evidence, value: string): boolean {
	return (
		Boolean(item.url) && holdsAddress(value) && !value.includes(item.url ?? "")
	);
}

/** Where and when it was read, as a note after the value: ` (GitHub repository, read 2026-12-12 12:00 UTC)`. */
function note(item: Evidence, withLink: boolean): string {
	const { source, url } = item;
	const parts = [
		...(withLink && url ? [link("link", url)] : []),
		// A source is linked unless the evidence already links to a page.
		...(source
			? [
					`${url ? escapeText(source.label) : link(source.label, source.url)}, read ${utcTime(source.readAt)}`,
				]
			: []),
	];
	return parts.length > 0 ? ` (${parts.join("; ")})` : "";
}

const indent = (lines: readonly string[]) => lines.map((line) => `  ${line}`);

/** A value of several lines is shown as it is, in a code block under its label. */
function manyLines(item: Evidence, lines: readonly string[]): string[] {
	const label = oneLine(item.label, labelLimit);
	const heading = item.url ? link(label, item.url) : escapeText(label);
	const shown = lines
		.slice(0, lineCount)
		.map((line) => oneLine(line, lineLimit));
	const more = lines.length - shown.length;
	return [
		`- ${heading}${note(item, false)}:`,
		...indent(fencedBlock(shown)),
		...(more > 0 ? [`  (${more} more lines not shown)`] : []),
	];
}

function oneLineItem(item: Evidence, text: string): string {
	const label = escapeText(oneLine(item.label, labelLimit));
	const value = oneLine(text, valueLimit);
	const apart = separateLink(item, value);
	const shown =
		value === ""
			? "(empty)"
			: item.url && !holdsAddress(value)
				? link(value, item.url)
				: escapeText(value);
	return `- ${label}: ${shown}${note(item, apart)}`;
}

function evidenceItem(item: Evidence): string[] {
	const lines = item.value.split(/\r?\n/).filter((line) => line.trim() !== "");
	return lines.length > 1
		? manyLines(item, lines)
		: [oneLineItem(item, lines[0] ?? "")];
}

/** The evidence of a result as the lines of a Markdown list: label, value, a link where there is one, where and when it was read. */
export function evidenceLines(items: readonly Evidence[]): string[] {
	return items.flatMap(evidenceItem);
}
