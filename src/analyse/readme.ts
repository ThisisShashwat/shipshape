import {
	languageHeadings,
	mentionTerms,
	storySecretNouns,
} from "../catalogue/readme-words.ts";
import { readmeThresholds } from "../catalogue/thresholds.ts";
import type {
	MentionKind,
	ReadmeHeading,
	ReadmeSummary,
} from "../model/readme.ts";
import { type Block, readBlocks } from "./readme-blocks.ts";
import { findInlineCommands, findRunCommands } from "./readme-commands.ts";
import { inlineCandidates } from "./readme-inline.ts";
import { guessLanguage } from "./readme-language.ts";
import { withoutBareTokens } from "./readme-model-tokens.ts";
import { parseReadme } from "./readme-parse.ts";
import { buildCodeBlocks, buildSections } from "./readme-sections.ts";
import { readTargets } from "./readme-targets.ts";
import { matchTemplate } from "./readme-template.ts";
import { statedTerms, withoutBareEnv } from "./terms.ts";
import { countWords, normalise, termsIn } from "./words.ts";

const mentionKinds = Object.keys(mentionTerms) as MentionKind[];

/** The first top-level heading: the one with the lowest level number the README uses. */
function titleOf(headings: readonly ReadmeHeading[]): string | undefined {
	const top = Math.min(...headings.map((heading) => heading.level));
	return headings.find((heading) => heading.level === top)?.text;
}

/** The first prose paragraph: not a list item or a table row. */
function firstParagraphOf(blocks: readonly Block[]): string | undefined {
	for (const block of blocks) {
		if (block.kind === "prose" && block.form === "paragraph") return block.text;
	}
	return undefined;
}

/**
 * A tagline written as a subtitle: the heading right under the title (badges and pictures are not
 * blocks, so they may sit between) when it is a sentence ending in a full stop. A heading that is a
 * label ("To self host:", "Features") does not end that way. A centred logo block writes its title
 * and subtitle as HTML (`<h1>` and `<h3>`) and the subtitle has no full stop, so a deeper HTML
 * heading under an HTML title counts when it is as long as a sentence.
 */
function taglineOf(blocks: readonly Block[]): string | undefined {
	const [title, under] = blocks;
	if (title?.kind !== "heading" || under?.kind !== "heading") return undefined;
	const subtitle =
		title.html === true &&
		under.html === true &&
		under.level > title.level &&
		countWords(under.text) >= readmeThresholds.whatWords;
	return under.text.endsWith(".") || subtitle ? under.text : undefined;
}

/**
 * Whether the first heading is the title: the README starts with it, or it is a top-level heading
 * that follows a line or two (a logo's tagline above `# Title`). A deeper heading after text is a
 * section, and the text before it is the whole opening.
 */
function hasTitle(blocks: readonly Block[]): boolean {
	const first = blocks.find((block) => block.kind === "heading");
	return (
		first?.kind === "heading" && (blocks[0] === first || first.level === 1)
	);
}

/**
 * The words of the longest of the first three paragraphs of the opening: after the title (the first
 * heading, when it is the title, and a tagline under it) and before the first section heading.
 */
function openingParagraphWordsOf(
	blocks: readonly Block[],
	hasTagline: boolean,
): number {
	const allowed = (hasTitle(blocks) ? 1 : 0) + (hasTagline ? 1 : 0);
	let headings = 0;
	const words: number[] = [];
	for (const block of blocks) {
		if (block.kind === "heading") {
			// "## English" opens the README's own text in a README that has translations.
			if (languageHeadings.includes(normalise(block.text))) continue;
			// A sentence in an HTML heading (`<h3 align="center">A cli to browse and watch anime.</h3>`) is how a centred header says what the project is: not a section. Under a title it is the tagline, which has its own reading.
			const sentence = countWords(block.text);
			if (
				block.html === true &&
				!hasTagline &&
				sentence >= readmeThresholds.whatWords
			) {
				words.push(sentence);
				if (words.length === 3) break;
				continue;
			}
			headings += 1;
			if (headings > allowed) break;
		} else if (block.kind === "prose" && block.form === "paragraph") {
			words.push(block.words);
			if (words.length === 3) break;
		}
	}
	return Math.max(0, ...words);
}

/** Everything a rule may search for a word: headings, prose and code, without addresses. */
function plainTextOf(blocks: readonly Block[]): string {
	return blocks
		.map((block) => (block.kind === "item" ? "" : block.text))
		.join("\n");
}

/**
 * The running text alone, for the guess at the language: no headings (a title is often English
 * whatever the rest is), no code, no table, whose cells are names and numbers (a parts list has
 * almost none of the little words a guess counts, in any language), and no link text, which is a
 * name or a title too (a list of `Day 1: [python](..), [rust](..)` lines is not prose).
 */
function proseTextOf(blocks: readonly Block[]): string {
	return blocks
		.map((block) =>
			block.kind === "prose" && block.form !== "table" ? block.unlinked : "",
		)
		.join("\n");
}

/** "secret areas" and "a secret ending" are part of a game, not a key: they are left out before the search for settings. */
const storySecret = new RegExp(
	`\\bsecrets?[\\s-]+(?:${storySecretNouns.join("|")})\\b`,
	"gi",
);

function mentionsIn(
	text: string,
	settingsText: string,
): Record<MentionKind, string[]> {
	return Object.fromEntries(
		mentionKinds.map((kind) => [
			kind,
			termsIn(kind === "env" ? settingsText : text, mentionTerms[kind]),
		]),
	) as Record<MentionKind, string[]>;
}

/**
 * What a README is made of, read from the Markdown syntax tree and from the HTML in it: headings,
 * the first paragraph, words of prose, sections with their code and numbered steps, images,
 * links, the commands that run the project, and the terms the rules look for. Pure.
 */
export function summariseReadme(markdown: string): ReadmeSummary {
	const tree = parseReadme(markdown);
	const blocks = readBlocks(tree);
	const { images, links } = readTargets(tree);
	const headings = blocks.flatMap((block) =>
		block.kind === "heading" ? [{ level: block.level, text: block.text }] : [],
	);
	const codeBlocks = buildCodeBlocks(blocks);
	const firstParagraph = firstParagraphOf(blocks);
	const tagline = taglineOf(blocks);
	const title = titleOf(headings);
	const template = matchTemplate(blocks);
	const plainText = plainTextOf(blocks);
	const settingsText = withoutBareEnv(
		withoutBareTokens(
			plainText.replace(storySecret, " "),
			[title, tagline, firstParagraph].filter(Boolean).join("\n"),
		),
	);
	return {
		...(title === undefined ? {} : { title }),
		headings,
		...(tagline === undefined ? {} : { tagline }),
		...(firstParagraph === undefined ? {} : { firstParagraph }),
		firstParagraphWords: countWords(firstParagraph ?? ""),
		openingParagraphWords: openingParagraphWordsOf(
			blocks,
			tagline !== undefined,
		),
		proseWords: blocks.reduce(
			(sum, block) => sum + (block.kind === "prose" ? block.words : 0),
			0,
		),
		listItems: blocks.filter((block) => block.kind === "item").length,
		sections: buildSections(blocks),
		codeBlocks,
		runCommands: findRunCommands(codeBlocks),
		inlineCommands: findInlineCommands(inlineCandidates(tree, blocks)),
		images,
		links,
		mentions: mentionsIn(plainText, settingsText),
		settings: statedTerms(settingsText, mentionTerms.env),
		...(template === undefined ? {} : { template }),
		language: guessLanguage(proseTextOf(blocks)),
	};
}
