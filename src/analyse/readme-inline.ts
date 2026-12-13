import type { Paragraph, PhrasingContent, Root } from "mdast";
import { visit } from "unist-util-visit";
import type { Block } from "./readme-blocks.ts";

/** A command in double quotes, straight or curly: just use "pip install hcai". */
const quoted = /"([^"\n]{3,120})"|“([^”\n]{3,120})”/g;

/** A list item that is a command and nothing else is short; a sentence about one is long enough to be left out. */
const longestItem = 100;

/** Stands for a code span in a line: such a line is prose around a command that is read by itself. */
const codeSpan = "\u0000";

/** A paragraph's text with its line breaks kept: a soft one is a newline inside a text node, a hard one is a `break`. */
function textWithBreaks(node: Paragraph | PhrasingContent): string {
	if (node.type === "break") return "\n";
	if (node.type === "inlineCode") return codeSpan;
	if ("value" in node) return node.value;
	return "children" in node ? node.children.map(textWithBreaks).join("") : "";
}

/** A sentence ends a word with a full stop; a path or an option (`pip install -e .`) does not. */
const endsAsSentence = /\w[.!?,;]$/;

/**
 * The lines of a paragraph that follow a line ending in a colon: a step that runs on to its
 * command with no fence ("Install the connector:", then `pip install x` on the next line). A line
 * with a code span in it or one that ends as a sentence is prose wrapped after a colon, not a command.
 */
function linesAfterColon(paragraph: Paragraph): string[] {
	const lines = textWithBreaks(paragraph)
		.split(/\r?\n/)
		.map((line) => line.trim());
	return lines.filter(
		(line, index) =>
			line !== "" &&
			lines[index - 1]?.endsWith(":") === true &&
			!line.includes(codeSpan) &&
			!endsAsSentence.test(line),
	);
}

/**
 * The strings of a README's running text that may be commands: inline code spans, text in double
 * quotes, list items short enough to be only a command, and the line after a line that ends in a
 * colon. Whether each is a command is for `findInlineCommands`. Code blocks are not here: they
 * have their own reading.
 */
export function inlineCandidates(
	tree: Root,
	blocks: readonly Block[],
): string[] {
	const found: string[] = [];
	visit(tree, (node) => {
		// A code span may run over several lines (a chain of `&&` commands): each line is one command.
		if (node.type === "inlineCode") found.push(...node.value.split(/\r?\n/));
		if (node.type === "paragraph") found.push(...linesAfterColon(node));
		if (node.type === "text") {
			for (const match of node.value.matchAll(quoted)) {
				found.push(match[1] ?? match[2] ?? "");
			}
		}
	});
	for (const block of blocks) {
		if (
			block.kind === "prose" &&
			block.form === "list" &&
			block.text.length <= longestItem
		) {
			found.push(block.text);
		}
	}
	return found;
}
