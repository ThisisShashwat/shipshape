/** A block is the lines of one paragraph, list or heading. */
export type Block = string[];

/** The blocks that have lines, one after another with a blank line between them. */
export function joinBlocks(blocks: readonly Block[]): Block {
	return blocks
		.filter((block) => block.length > 0)
		.flatMap((block, index) => (index === 0 ? block : ["", ...block]));
}
