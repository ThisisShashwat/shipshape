import { starterTemplates } from "../catalogue/templates.ts";
import type { TemplateMatch } from "../model/readme.ts";
import { type Block, readBlocks } from "./readme-blocks.ts";
import { parseReadme } from "./readme-parse.ts";
import { countWords, normalise } from "./words.ts";

/** A line of at least this many words is a sentence of the starter, not a heading that anyone could share. */
const distinctiveWords = 5;

type Line = { key: string; words: number; prose: boolean };
type Starter = { id: string; name: string; keys: ReadonlySet<string> };

/** Lines are compared by their words alone: case, punctuation, links and numbers (versions, ports) do not count. */
function keyOf(text: string): string {
	return normalise(text.replace(/\d+/g, " "));
}

function lineOf(text: string, prose: boolean): Line {
	return { key: keyOf(text), words: countWords(text), prose };
}

/** The headings, prose lines and code lines of a README, as comparable lines. */
function linesOf(blocks: readonly Block[]): Line[] {
	return blocks
		.flatMap((block): Line[] => {
			if (block.kind === "heading") return [lineOf(block.text, false)];
			if (block.kind === "prose") return [lineOf(block.text, true)];
			if (block.kind === "item") return [];
			return block.text
				.split(/\r?\n/)
				.filter((line) => line.trim() !== "")
				.map((line) => lineOf(line, false));
		})
		.filter((line) => line.key !== "");
}

let starters: Starter[] | undefined;

/** Every version of every starter text, read the same way as a README, once. */
function allStarters(): Starter[] {
	starters ??= starterTemplates.flatMap((template) =>
		template.versions.map((version) => ({
			id: template.id,
			name: template.name,
			keys: new Set(
				linesOf(readBlocks(parseReadme(version.lines.join("\n")))).map(
					(line) => line.key,
				),
			),
		})),
	);
	return starters;
}

function compare(
	lines: readonly Line[],
	total: number,
	starter: Starter,
): TemplateMatch & { matched: number } {
	let matched = 0;
	let distinctiveLines = 0;
	let ownProseWords = 0;
	for (const line of lines) {
		if (starter.keys.has(line.key)) {
			matched += line.words;
			if (line.words >= distinctiveWords) distinctiveLines += 1;
		} else if (line.prose) {
			ownProseWords += line.words;
		}
	}
	return {
		id: starter.id,
		name: starter.name,
		overlap: matched / total,
		distinctiveLines,
		ownProseWords,
		matched,
	};
}

/**
 * The starter whose default README this one shares the most lines with, when it shares at least
 * one sentence (a line of five words or more): how much of the README is the starter's own text,
 * and how much prose is the author's. Nothing when no starter shares a sentence.
 */
export function matchTemplate(
	blocks: readonly Block[],
): TemplateMatch | undefined {
	const lines = linesOf(blocks);
	const total = lines.reduce((sum, line) => sum + line.words, 0);
	if (total === 0) return undefined;
	let best: (TemplateMatch & { matched: number }) | undefined;
	for (const starter of allStarters()) {
		const found = compare(lines, total, starter);
		if (found.distinctiveLines > 0 && found.matched > (best?.matched ?? 0)) {
			best = found;
		}
	}
	if (!best) return undefined;
	const { matched: _matched, ...match } = best;
	return match;
}
