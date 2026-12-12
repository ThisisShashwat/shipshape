import type { Root } from "mdast";
import { visit } from "unist-util-visit";
import type { Block } from "./readme-blocks.ts";

/** A command in double quotes, straight or curly: just use "pip install hcai". */
const quoted = /"([^"\n]{3,120})"|“([^”\n]{3,120})”/g;

/** A list item that is a command and nothing else is short; a sentence about one is long enough to be left out. */
const longestItem = 100;

/**
 * The strings of a README's running text that may be commands: inline code spans, text in double
 * quotes, and list items short enough to be only a command. Whether each is a command is for
 * `findInlineCommands`. Code blocks are not here: they have their own reading.
 */
export function inlineCandidates(
	tree: Root,
	blocks: readonly Block[],
): string[] {
	const found: string[] = [];
	visit(tree, (node) => {
		// A code span may run over several lines (a chain of `&&` commands): each line is one command.
		if (node.type === "inlineCode") found.push(...node.value.split(/\r?\n/));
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
