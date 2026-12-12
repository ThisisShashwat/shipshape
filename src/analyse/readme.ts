import { mentionTerms, storySecretNouns } from "../catalogue/readme-words.ts";
import type {
	MentionKind,
	ReadmeHeading,
	ReadmeSummary,
} from "../model/readme.ts";
import { type Block, readBlocks } from "./readme-blocks.ts";
import { findRunCommands } from "./readme-commands.ts";
import { parseReadme } from "./readme-parse.ts";
import { buildCodeBlocks, buildSections } from "./readme-sections.ts";
import { readTargets } from "./readme-targets.ts";
import { matchTemplate } from "./readme-template.ts";
import { statedTerms } from "./terms.ts";
import { countWords, termsIn } from "./words.ts";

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

/** Everything a rule may search for a word: headings, prose and code, without addresses. */
function plainTextOf(blocks: readonly Block[]): string {
	return blocks
		.map((block) => (block.kind === "item" ? "" : block.text))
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
	const title = titleOf(headings);
	const template = matchTemplate(blocks);
	const plainText = plainTextOf(blocks);
	const settingsText = plainText.replace(storySecret, " ");
	return {
		...(title === undefined ? {} : { title }),
		headings,
		...(firstParagraph === undefined ? {} : { firstParagraph }),
		firstParagraphWords: countWords(firstParagraph ?? ""),
		proseWords: blocks.reduce(
			(sum, block) => sum + (block.kind === "prose" ? block.words : 0),
			0,
		),
		listItems: blocks.filter((block) => block.kind === "item").length,
		sections: buildSections(blocks),
		codeBlocks,
		runCommands: findRunCommands(codeBlocks),
		images,
		links,
		mentions: mentionsIn(plainText, settingsText),
		settings: statedTerms(settingsText, mentionTerms.env),
		...(template === undefined ? {} : { template }),
	};
}
