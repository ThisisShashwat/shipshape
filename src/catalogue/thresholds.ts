/**
 * The numbers the history rules compare with. They are shipshape's own choices (assumption 2 of
 * docs/ship-requirements.md), kept in one place so each can be changed here.
 */
export const commitThresholds = {
	/** Fewer commits than this and the rule is not met. */
	atLeast: 2,
	/** This many or more commits pass; the commits between `atLeast` and this are borderline. */
	several: 5,
} as const;

/** Commits made on fewer distinct days than this are all on one day. */
export const spreadDays = 2;

/** How many of a repository's git submodules are looked up to see whether each is public (one request each). */
export const submodulesChecked = 5;

/** An author date and committer date further apart than this many days suggests a rewritten history. */
export const rewriteGapDays = 1;
