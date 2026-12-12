import { starterFingerprints } from "../catalogue/template-fingerprints.ts";
import type { TemplateMatch } from "../model/readme.ts";
import { type Block, readBlocks } from "./readme-blocks.ts";
import { parseReadme } from "./readme-parse.ts";
import { countWords, normalise } from "./words.ts";

/** A line of at least this many words is a sentence of the starter, not a heading that anyone could share. */
const distinctiveWords = 5;

/** A fingerprint is 32 bits written as this many characters of `digits`. */
const fingerprintLength = 6;
const digits =
	"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** A line of a README or a starter, as it is compared: its words, their fingerprint, how many there are, and whether it is prose. */
type Line = { key: string; print: string; words: number; prose: boolean };
type Starter = { id: string; name: string; keys: ReadonlySet<string> };

/** Lines are compared by their words alone: case, punctuation, links and numbers (versions, ports) do not count. */
function keyOf(text: string): string {
	return normalise(text.replace(/\d+/g, " "));
}

/**
 * Six characters that stand for a line's words (FNV-1a, 32 bits). The app holds each starter text
 * as these, not as text: the texts weighed 11 kB gzipped and only their lines' identity is used.
 * Two different lines share one with a chance of about one in 4 billion; among the 315 lines of
 * the starters a test shows there is no shared fingerprint.
 */
export function fingerprint(key: string): string {
	let hash = 0x811c9dc5;
	for (let i = 0; i < key.length; i++) {
		hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
	}
	let token = "";
	for (let i = 0; i < fingerprintLength; i++) {
		token += digits[hash & 63];
		hash >>>= 6;
	}
	return token;
}

function lineOf(text: string, prose: boolean): Line {
	const key = keyOf(text);
	return {
		key,
		print: key === "" ? "" : fingerprint(key),
		words: countWords(text),
		prose,
	};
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

/** The distinct lines of a starter text, as they are compared. */
export function keysOfStarter(text: string): string[] {
	const keys = linesOf(readBlocks(parseReadme(text))).map((line) => line.key);
	return [...new Set(keys)];
}

/**
 * The fingerprints of the distinct lines of a starter text, one after the other with nothing
 * between them: what `catalogue/template-fingerprints.ts` holds for each version (see
 * scripts/make-template-fingerprints.ts, and the test that keeps the two in step).
 */
export function fingerprintsOfStarter(text: string): string {
	return keysOfStarter(text).map(fingerprint).join("");
}

function tokensOf(fingerprints: string): Set<string> {
	const tokens = new Set<string>();
	for (let i = 0; i < fingerprints.length; i += fingerprintLength) {
		tokens.add(fingerprints.slice(i, i + fingerprintLength));
	}
	return tokens;
}

let starters: Starter[] | undefined;

/** Every version of every starter, from its fingerprints, once. */
function allStarters(): Starter[] {
	starters ??= starterFingerprints.flatMap((template) =>
		template.versions.map((fingerprints) => ({
			id: template.id,
			name: template.name,
			keys: tokensOf(fingerprints),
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
		if (starter.keys.has(line.print)) {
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
