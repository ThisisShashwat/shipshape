/**
 * Where a submission sits in a batch, and which other rows use the same repository. Only a batch
 * knows this: a check of one submission cannot see another.
 */
export type BatchFacts = {
	/** This row, counting from 1. */
	row: number;
	/** How many rows the batch has. */
	rows: number;
	/** The other rows whose Code URL names the same repository (equal under `normaliseCodeKey`). */
	sharedWith: number[];
};
