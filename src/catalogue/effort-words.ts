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

/** A command line that compiles the project: the only way to run it may be to build it first. */
export const buildCommandPattern =
	/^(?:cargo build|make(?:\s|$)|cmake\b|go build|mvn (?:package|install)|gradlew? build|npm run build|yarn build|pnpm build|dotnet build|zig build)/;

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
