/**
 * Words in a README that say trying the project takes more than opening it: an account, a key or
 * token, a service to run. They are evidence for the questions of docs/ship-requirements.md
 * (PLAY-NO-TECH, PLAY-SETUP-TIME), shown to a person, never a verdict.
 */
export const accountWords: readonly string[] = [
	"account",
	"sign up",
	"signup",
	"register",
	"log in",
	"login",
	"sign in",
];

export const keyWords: readonly string[] = [
	"api key",
	"api keys",
	"token",
	"secret",
	"credentials",
	".env",
];

export const serviceWords: readonly string[] = [
	"database",
	"postgres",
	"postgresql",
	"mysql",
	"mongodb",
	"redis",
	"docker",
	"kubernetes",
];

/**
 * Words in the same sentence as an account, key or service that say how the README presents it.
 * A sentence with one of the first list calls it optional, or not needed ("an optional token",
 * "for a higher limit", "no account"); the second list is for the kinds of thing a tool handles
 * ("what kind of project it is (a web app, a Docker image)"), where the word is a name and not a
 * need; the third says it is required. They are checked in that order, so "not required" is
 * optional. A heuristic: the evidence shows each term with the way it was read, and a person judges.
 */
export const optionalCues: readonly string[] = [
	"optional",
	"optionally",
	"if you have",
	"if you want",
	"if you like",
	"if you would like",
	"if you'd like",
	"if you need",
	"if needed",
	"not required",
	"isn't required",
	"not needed",
	"no need",
	"don't need",
	"do not need",
	"doesn't need",
	"does not need",
	"without a",
	"no account",
	"no login",
	"no sign up",
	"no signup",
	"no api key",
	"no api keys",
	"no token",
	// What the project itself does not do or ask for. Only the third person: "do not commit your
	// key" says a key exists, so imperatives are left to read as a need.
	"never calls",
	"never uses",
	"never asks",
	"never sends",
	"never reads",
	"never stores",
	"never needs",
	"does not use",
	"doesn't use",
	"does not call",
	"doesn't call",
	"does not ask",
	"doesn't ask",
	"does not send",
	"doesn't send",
	"does not store",
	"doesn't store",
	"does not require",
	"doesn't require",
	"no keys",
	"no tokens",
	"no accounts",
	"no secrets",
	"higher limit",
	"higher request limit",
	"higher rate limit",
];

/**
 * Words that open a negated need: "fetches live rates without requiring an API key", "needs no
 * exchange account, API keys or database". Unlike the optional cues they count only for a term that
 * follows within `negatedNeedReach` words and in the same bracket, so "(the free plan needs no
 * card)" beside a key that is needed leaves the key required.
 */
export const negatedNeed =
	/\b(?:needs?|requires?)\s+no\b|\bwithout\s+(?:requiring|needing|an?|any)\b/gi;

/** How many words after a negated need's opener the term may be. */
export const negatedNeedReach = 8;

export const listCues: readonly string[] = [
	"kind of project",
	"kinds of project",
	"type of project",
	"types of project",
	"detects",
	"recognises",
	"recognizes",
];

export const requiredCues: readonly string[] = [
	"required",
	"requires",
	"require",
	"you need",
	"you'll need",
	"needs",
	"must",
];

/**
 * A command line that compiles the project: the only way to run it may be to build it first. The
 * Gradle and Maven wrappers by any path or with a shell in front (`.\gradlew build`, `sh ./gradlew build`,
 * `mvnw.cmd package`) are how a mod's README says it.
 */
export const buildCommandPattern =
	/^(?:cargo build|make(?:\s|$)|cmake\b|go build|mvn (?:package|install)|gradlew? build|(?:(?:ba|z)?sh\s+)?(?:\S*[\\/])?(?:mvnw|gradlew)(?:\.bat|\.cmd)?\s+(?:clean\s+)?(?:[\w.-]*:)*(?:build|package|install|assemble)\b|npm run build|yarn build|pnpm build|dotnet build|zig build)/;

/** Headings of a section that lists what the project can do. */
export const featureHeadingWords: readonly string[] = [
	"features",
	"feature",
	"highlights",
	"what it does",
	"what you can do",
	"what can it do",
	"functionality",
	"capabilities",
];

/**
 * A heading with one of these words beside a feature word is about reporting, requesting or planning
 * ("Issues, Bugs, Features", "Planned features", "Feature requests"), not what the project does now.
 */
export const notFeatureHeadingWords: readonly string[] = [
	"issue",
	"issues",
	"bug",
	"bugs",
	"request",
	"requests",
	"roadmap",
	"planned",
	"upcoming",
	"future",
	"todo",
	"to do",
	"wishlist",
	"ideas",
	"missing",
	"contributing",
];
