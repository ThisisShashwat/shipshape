/** Heading words that mark a README section as showing how to use a library (matched as whole words, case and punctuation ignored). */
export const usageHeadingWords: readonly string[] = [
	"usage",
	"example",
	"examples",
	"quick start",
	"quickstart",
	"getting started",
	"api",
	"reference",
	"documentation",
	"docs",
];

/**
 * Hosts where a library's documentation is published. A README link to one of these, or to an
 * address that starts with `docs.`, is a link to the docs.
 */
export const docsHosts: readonly string[] = [
	"readthedocs.io",
	"readthedocs.org",
	"docs.rs",
	"github.io",
	"gitbook.io",
	"pkg.go.dev",
];

/** Folders of a repository that hold written documentation. */
export const docsFolders: readonly string[] = ["docs", "doc", "documentation"];
