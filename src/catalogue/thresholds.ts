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

/**
 * HIST-SIGNIFICANT. The files of the newest `read` commits are looked up, one request each (they
 * count against GitHub's limit: 60 an hour without a token). A commit is a step in building the
 * project when it changes at least `smallEdit` lines of the project's own files (not its
 * documentation, pictures or lockfiles); `enough` such commits meet the rule.
 */
export const significantCommits = {
	read: 10,
	enough: 3,
	smallEdit: 5,
} as const;

/**
 * A host whose limit is below this many requests a window (GitHub's 60 an hour without a token,
 * GitLab's 500) is scarce: the commits are opened newest first, only as many as it takes to find
 * `significantCommits.enough` that change the project. At or above it (a token's 5,000 an hour) all
 * `significantCommits.read` are opened at once. A host that states no limit is read in full.
 */
export const plentifulLimit = 1000;

/** How many of a repository's git submodules are looked up to see whether each is public (one request each). */
export const submodulesChecked = 5;

/** How many Markdown files of a docs folder are read for a library's documented names and an extension's store links (one request each, none against the API limit). */
export const docsFilesRead = 3;

/** How many HTML pages are read for a program that rules out CSS or JavaScript in them (one request each, none against the API limit). */
export const pagesRead = 8;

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
	/** Fewer words of prose than this are too few to tell what language a README is in, when most letters are in a script other than Latin (Chinese, Cyrillic and so on: a short one is as clear as a long one): it is taken as English. */
	languageMinWords: 30,
	/** The same for prose in Latin letters, where a terse English README (a line of tools and routes) can have few common words: a 72-word one read 2.8 percent. */
	languageMinLatinWords: 100,
	/**
	 * A README whose prose has a smaller share of common English words than this is not in English.
	 * English prose has about a fifth, the shortest and terse English READMEs seen had 6 percent,
	 * READMEs written in two languages 5 to 10 percent, and one in any other language under 1
	 * percent (about 250 real READMEs in 8 languages, 2026-12-12). The guess is in
	 * `analyse/readme-language.ts`.
	 */
	languageEnglishShare: 0.03,
} as const;

/** How many of the pictures a README hosts elsewhere are loaded (README-IMAGE); each one is a request to its own host. */
export const readmePicturesLoaded = 3;

/** Milliseconds a README picture may take: a picture host that never answers must not hold the whole check (the screenshot keeps the transport's longer default). */
export const readmePictureTimeoutMs = 10_000;

/**
 * Seconds until a web project's first byte (docs/ship-requirements.md, HOST-WEB-SLOW): a warning
 * from `warnAt`, a failure above `failAt`. The command line gives up after `failAt` seconds, so a
 * site slower than that shows as a timeout, which is also the failure.
 */
export const startSeconds = { warnAt: 10, failAt: 30 } as const;

/**
 * The screenshot is big enough to see (SHOT-SIZE, docs/ship-requirements.md): a shorter side under
 * `shortSide` pixels, or a ratio of the longer side to the shorter above `ratio`, is a warning.
 */
export const screenshotSize = { shortSide: 200, ratio: 4 } as const;

/** The description rule's word counts: fewer than `failBelow` fails, fewer than `passAt` warns, more than `longAbove` warns. */
export const descriptionThresholds = {
	failBelow: 6,
	passAt: 10,
	longAbove: 200,
} as const;

/**
 * A pull request's description says what the contribution did (CONTRIB-DESC): this many words, once
 * the template's checklists, comments and headings are taken out.
 */
export const contributionThresholds = { descriptionWords: 10 } as const;
