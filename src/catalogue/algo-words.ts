/**
 * Signs that a repository is solutions to practice problems and not a project (PLAY-NOT-ALGO, section
 * 6 of docs/ship-requirements.md). They only raise a question for a person: "solutions" is also an
 * ordinary word, and a repository named for an algorithm site is not always a pile of answers.
 */
export const algorithmWords: readonly string[] = [
	"leetcode",
	"codeforces",
	"solutions",
	"dsa",
	"problem set",
	"advent of code",
	"hackerrank",
	"codechef",
	"atcoder",
	"kattis",
	"codewars",
	"competitive programming",
];

/** Source file extensions: a file named like a problem number counts only when it is code. */
export const problemFileExtensions: readonly string[] = [
	"py",
	"js",
	"ts",
	"java",
	"c",
	"cpp",
	"cc",
	"cs",
	"go",
	"rs",
	"rb",
	"kt",
	"swift",
	"php",
];

/** The name of a file without its extension that looks like a problem number: `0001-two-sum`, `problem12`, `q7`, `day3`. */
export const problemFileName =
	/^(?:\d{1,4}[-_. ].+|(?:problem|prob|question|q|p|day)[-_ ]?\d{1,4}(?:[-_. ].*)?)$/i;

/** How many such files make the pile look like practice problems. */
export const problemFilesNeeded = 5;

/**
 * And how much of the repository's source files they must be. A pile of practice problems is mostly
 * such files; a real project keeps a few numbered ones (levels of a game, a numbered tutorial), which
 * are a small part of its code.
 */
export const problemFilesShare = 1 / 3;

/** A database migrations folder (Django, Rails, Knex): its numbered files are never practice problems, and are not counted. */
export const migrationsFolder = /(?:^|\/)(?:migrations|migrate)\//i;
