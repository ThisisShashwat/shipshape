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

/** What the README rules compare with: shipshape's own choices (docs/ship-requirements.md). */
export const readmeThresholds = {
	/** Words a first paragraph or an "About" section needs to say what the project is. */
	whatWords: 6,
	/** Fewer words of prose than this is a stub. */
	stubWords: 25,
	/** This many words or more is a README with substance; the words between are thin. */
	solidWords: 60,
	/** A README that shares this much of a starter's text is the starter. */
	templateOverlap: 0.7,
} as const;

/** The description rule's word counts: fewer than `failBelow` fails, fewer than `passAt` warns, more than `longAbove` warns. */
export const descriptionThresholds = {
	failBelow: 6,
	passAt: 10,
	longAbove: 200,
} as const;
