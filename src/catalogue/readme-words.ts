import type { MentionKind, SectionKind } from "../model/readme.ts";

/**
 * Words and phrases that make a heading say what its section is for. A heading has the kind when
 * it contains one of them as whole words, after lower-casing and dropping punctuation and emoji
 * ("Quick-start 🚀" has "quick start"). The README rules of docs/ship-requirements.md name them.
 */
export const headingWords: Record<SectionKind, readonly string[]> = {
	what: [
		"about",
		"overview",
		"introduction",
		"intro",
		"what is",
		"what it is",
		"what it does",
		"description",
		"summary",
	],
	setup: [
		"install",
		"installation",
		"installing",
		"setup",
		"set up",
		"getting started",
		"get started",
		"quick start",
		"quickstart",
		// For a game or an app that people download, this is the install section.
		"download",
		"downloads",
		"downloading",
		"build",
		"building",
		"requirements",
		"prerequisites",
		// "How to self-host": for a project that people run themselves, this is the set-up section.
		"self host",
		"self hosting",
		"self hosted",
		"selfhost",
		"selfhosting",
	],
	run: [
		"usage",
		// "Use", "Using the app". A heading that only holds the word is excluded below ("Use cases").
		"use",
		"using",
		"run",
		"running",
		"how to use",
		// "Install and use", "Setup and use".
		"and use",
		"how to run",
		"how to play",
		// A game's controls are how it is played.
		"controls",
		// An app's shortcuts are how it is operated.
		"shortcuts",
		"hotkeys",
		"key bindings",
		"keybindings",
		"start",
		"play",
		"playing",
		"demo",
		"commands",
		// "On the command line". Not "cli": a title such as "my-cli" would make the whole README, which
		// is the section of its level-1 heading, a usage section.
		"command line",
		"launch",
		// A library's usage is its examples.
		"example",
		"examples",
		"synopsis",
	],
	tech: [
		"built with",
		"built using",
		"made with",
		"tech stack",
		"technology stack",
		"technologies",
		"technology",
		"tech",
		"stack",
		"how it works",
		"tools used",
	],
	credits: [
		"credits",
		"credit",
		"acknowledgements",
		"acknowledgments",
		"acknowledgement",
		"acknowledgment",
		"attribution",
		"attributions",
		"thanks",
		"thank you",
		"third party",
	],
	build: [
		"build",
		"building",
		"assembly",
		"assemble",
		"steps",
		"flashing",
		"flash",
	],
	controls: [
		"controls",
		"how to play",
		"gameplay",
		"key bindings",
		"keybindings",
		"keys",
		"keyboard",
	],
};

/** A heading with one of these words is about something else (running the tests, not the project). */
export const headingExclusions: Partial<
	Record<SectionKind, readonly string[]>
> = {
	// "Building Blocks" and "Build status" are not about building the project.
	setup: ["test", "tests", "testing", "blocks", "status", "badge", "badges"],
	build: ["blocks", "status", "badge", "badges"],
	// "Use cases", "Terms of use", "Fair use" and "Don't use" are about the word, not about using the project.
	run: [
		"test",
		"tests",
		"testing",
		"case",
		"cases",
		"terms",
		"fair",
		"commercial",
		"responsible",
		"acceptable",
		"don",
		"not",
	],
};

/**
 * Words and phrases a README can mention that a rule looks for, matched as whole words after
 * lower-casing and dropping punctuation (so ".env" is the word "env" and "chmod +x" is "chmod x").
 */
export const mentionTerms: Record<MentionKind, readonly string[]> = {
	controls: [
		"wasd",
		"arrow keys",
		"arrow key",
		"click",
		"press space",
		"spacebar",
		"space bar",
		"mouse",
		"keyboard",
		"tap",
		"swipe",
		"gamepad",
		"joystick",
	],
	sideload: [
		"unknown sources",
		"unknown apps",
		"sideload",
		"sideloading",
		"adb install",
		"altstore",
		"sideloadly",
		"xcode",
	],
	unsigned: [
		"gatekeeper",
		"smartscreen",
		"unidentified developer",
		"right click",
		"xattr",
		"chmod +x",
		"windows protected your pc",
		"run anyway",
		"open anyway",
	],
	flashing: ["flash", "flashing", "bootsel", "dfu", "uf2"],
	demoLogin: [
		"demo account",
		"demo user",
		"demo login",
		"demo credentials",
		"demo password",
		"test account",
		"test user",
		"test login",
		"test credentials",
		"guest account",
		"guest login",
		"guest user",
		"guest",
		"without signing in",
		"without logging in",
		"no login",
		"no sign in",
		"no account",
	],
	emulator: [
		"emulator",
		"emulators",
		"emulation",
		"retroarch",
		"mgba",
		"bgb",
		"fceux",
		"mesen",
		"snes9x",
		"dosbox",
		"qemu",
		"wokwi",
		"sprig",
	],
	env: [".env", "api key", "apikey", "token", "secret", "client secret"],
	origin: [
		"based on",
		"forked from",
		"fork of",
		"inspired by",
		"ported from",
		"port of",
	],
};

/**
 * Words that show a README is about language models, where "token" is mostly a piece of text ("a
 * token budget", "predict the next token", "a 32K-token context") and not a credential. Of 20
 * READMEs of LLM and MCP projects that were told to document a "token" and mentioned nothing else
 * of the kind, 7 meant model tokens in every sentence.
 */
export const languageModelWords: readonly string[] = [
	"llm",
	"llms",
	"language model",
	"language models",
	"gpt",
	"chatgpt",
	"openai",
	"anthropic",
	"claude",
	"gemini",
	"embedding",
	"embeddings",
	"context window",
	"transformer",
	"transformers",
];

/**
 * Words that show, in a README's opening, that the project is a game, where "token" is mostly a
 * collectible ("collect tokens"), a coin or a token bucket. Of the 6 READMEs of 1492 saved that say
 * "game" in their first 1500 characters and whose only setting was "token", 5 meant no credential.
 */
export const gameWords: readonly string[] = ["game", "games", "gameplay"];

/**
 * What in front of "token" makes it a credential, in such a README: "API token", "bot token",
 * "GITHUB_TOKEN". A bare "token" there is left out when the settings are searched.
 */
export const credentialTokenPrefix =
	/(?:api|access|auth|authentication|bearer|bot|oauth|jwt|github|gh|slack|discord|refresh|session|secret|service|app|telegram|hf|hugging\s?face|npm|pypi|notion|linear)[\s_-]*$/i;

/**
 * Nouns that make "secret" part of a game or a story, not a key: "secret areas", "a secret ending".
 * A "secret" followed by one of them is left out before the README is searched for settings.
 */
export const storySecretNouns: readonly string[] = [
	"area",
	"areas",
	"room",
	"rooms",
	"level",
	"levels",
	"ending",
	"endings",
	"boss",
	"bosses",
	"passage",
	"passages",
	"door",
	"doors",
	"path",
	"paths",
	"item",
	"items",
	"weapon",
	"weapons",
	"menu",
	"character",
	"characters",
	"stage",
	"stages",
	"world",
	"worlds",
	"base",
	"lair",
	"achievement",
	"achievements",
	"garden",
	"cave",
	"caves",
	"tunnel",
	"tunnels",
	"message",
	"messages",
	"mission",
	"missions",
	"location",
	"locations",
	"chest",
	"chests",
	"collectable",
	"collectables",
	"collectible",
	"collectibles",
	"santa",
	"sauce",
	"ingredient",
	"ingredients",
];

/** Phrases with which a README says what the project is made with: "built with Flutter", "written in Python". */
export const techPhrases: readonly string[] = [
	"built with",
	"built using",
	// "built in Rust and TypeScript": a footer line says it so (the phrase is "built in <a tool>", not "built-in <a feature>").
	// "built in Rust and TypeScript": a footer line says it so (the phrase is "built in <a tool>", not "built-in <a feature>").
	"built in",
	"made with",
	"made using",
	"created with",
	"created using",
	"developed with",
	"developed using",
	"coded with",
	"coded using",
	"coded in",
	"written in",
	"written with",
	"written using",
	"programmed in",
	"powered by",
	// "built entirely in Unity 6 using C#": "entirely" between the verb and the preposition.
	"built entirely in",
	"built entirely with",
	"built entirely using",
	"made entirely in",
	"made entirely with",
	"made entirely using",
	"written entirely in",
	"written entirely with",
	"written entirely using",
	"coded entirely in",
	"coded entirely with",
	"developed entirely in",
	"uses",
];

/**
 * A heading that is only the name of a language, lower case: a README that holds its own
 * translations has one for each, and the text under the first is the README itself.
 */
export const languageHeadings: readonly string[] = [
	"english",
	"español",
	"espanol",
	"spanish",
	"français",
	"francais",
	"french",
	"deutsch",
	"german",
	"português",
	"portugues",
	"portuguese",
	"italiano",
	"italian",
	"nederlands",
	"dutch",
	"polski",
	"polish",
	"türkçe",
	"turkish",
	"русский",
	"russian",
	"українська",
	"中文",
	"简体中文",
	"繁體中文",
	"chinese",
	"日本語",
	"japanese",
	"한국어",
	"korean",
	"العربية",
	"arabic",
	"हिन्दी",
	"hindi",
	"bahasa indonesia",
	"indonesian",
	"tiếng việt",
	"vietnamese",
];

/**
 * Words after one of those phrases that say a feeling, a debt or a place, not a technology: "made
 * with love", "made entirely in India".
 */
export const notTechnology: readonly string[] = [
	"love",
	"care",
	"passion",
	"coffee",
	"heart",
	"hearts",
	"fun",
	"joy",
	"pride",
	"tears",
	"sweat",
	"help",
	// "Built in Public": a way of working, not a tool.
	"public",
	"india",
	"usa",
	"uk",
	"canada",
	"germany",
	"france",
	"brazil",
	"australia",
	"japan",
	"china",
	"bengaluru",
	"bangalore",
	"california",
	"london",
];

/** Words that may stand between a phrase and the tool it names: "made using the Django framework". */
export const techFillerWords: readonly string[] = [
	"the",
	"a",
	"an",
	"pure",
	"plain",
	"vanilla",
];

/** Words that end the part of a sentence that names the technology: "built with Flutter for the contest". */
export const techBoundaryWords: readonly string[] = [
	"with",
	"by",
	"for",
	"during",
	"at",
	"to",
	"from",
	"as",
	"because",
	"so",
	"while",
	"when",
	"where",
];

/** Hosts whose images are status badges (the image's host ends with one of these). */
export const badgeHosts: readonly string[] = [
	"shields.io",
	"badgen.net",
	"badge.fury.io",
	"badges.gitter.im",
	"forthebadge.com",
	"codecov.io",
	"coveralls.io",
	"travis-ci.org",
	"travis-ci.com",
	"circleci.com",
	"codacy.com",
	"snyk.io",
	"david-dm.org",
	"komarev.com",
	"badgesize.io",
	"seeyoufarm.com",
	"hitscounter.dev",
	// The buttons of the services a README links for gifts and live demos: a picture of a button, not of the project (6 of the 467 saved READMEs with a picture that is not a badge had only one: Ko-fi 3, Buy Me a Coffee 2, StackBlitz 1).
	"ko-fi.com",
	"buymeacoffee.com",
	"liberapay.com",
	"stackblitz.com",
];

/** A path with one of these words is a badge on any host (`.../badge.svg`, `/badges/...`). */
export const badgePath = /(^|[/._-])badges?([/._-]|$)/i;

/**
 * The alt text of a button picture that a README keeps in its own folder ("Join our Discord",
 * "Download on Modrinth", "Support me on Ko-fi"): it asks the reader to do something and shows nothing
 * of the project. Read from the start of the text, and only these calls, so "Watch the showcase on
 * YouTube" (a video's thumbnail) and "Discord Desk Icon" (a project's own icon) are pictures.
 */
export const buttonAlt =
	/^\s*(?:join (?:us|our|the|my)\b|download (?:on|from|for|it)\b|get it on\b|support me\b|buy me\b|donate\b|sponsor (?:me|us)\b|open in\b)/i;

/**
 * The words of a picture's file name that say it is the project's mark and not a view of it: a logo,
 * an icon, a banner or a header (`assets/logo.svg`, `icon-192.png`, `docs/images/banner.webp`). Of 470
 * recent READMEs with a picture that shows, 68 had only pictures named so (2026-12-17), and the alt
 * text of those says the project's name or tagline.
 */
export const logoFileWords: readonly string[] = [
	"logo",
	"logos",
	"logomark",
	"wordmark",
	"icon",
	"icons",
	"favicon",
	"emblem",
	"banner",
	"header",
	"masthead",
];

/** File names that are a mark by the whole name: `pack.png` (the icon of a Minecraft pack) and `mark.png`. */
export const logoFileNames: readonly string[] = ["pack", "mark"];

/**
 * Words that make a file a view of something even when it is also named for a logo or an icon
 * (`icon-preview.png`, `banner-screenshot.png`, `header-demo.gif`).
 */
export const viewFileWords: readonly string[] = [
	"screenshot",
	"screenshots",
	"screen",
	"demo",
	"preview",
	"example",
	"gameplay",
	"anatomy",
	"diagram",
	"ui",
	"usage",
];

/** Code block languages that hold shell commands. A block with no language is read as shell too. */
export const shellLanguages: readonly string[] = [
	"bash",
	"sh",
	"shell",
	"zsh",
	"console",
	"terminal",
	"powershell",
	"ps1",
	"pwsh",
	"cmd",
	"bat",
	"batch",
	"text",
	"txt",
	"sh-session",
	"shellsession",
	"shell-script",
	"ksh",
	"csh",
	"tcsh",
	"fish",
	"nu",
	"nushell",
	"batchfile",
	"dosbatch",
];

/** Switching on a virtual environment: the `activate` script of a Python one, by any path, with or without `source`, with its Windows and shell-specific names. */
const activation =
	/^(?:(?:source|\.)\s+)?(?:\S*[\\/])?activate(?:\.(?:bat|ps1|fish|csh))?$/i;

/** Command lines that are not a way to run the project, whatever follows (installing, copying, building). */
export const notRunCommands: readonly RegExp[] = [
	/^(npm|pnpm|yarn|bun)\s+(run\s+)?(install|i|ci|add|build|test|lint|format|typecheck|type-check|check|checks|verify|validate|coverage|clean)\b/,
	// A program may be named by its path (`.venv\Scripts\python`, `venv/bin/pip`) and `py` is the Windows launcher.
	// `pipx run tool` starts a tool without installing it, like `npx`.
	/^(?:\S*[\\/])?(?:pip3?(?:\.exe)?\s+|pipx(?:\.exe)?\s+(?!run\b))/,
	/^(uv\s+pip|conda|gem|composer|go\s+get|cargo\s+install)\s+/,
	/^uv\s+(sync|add|init|venv)\b/,
	/^(cargo|go|dotnet|make|mvn|gradle)\s+(build|test|install|restore|clean|check)\b/,
	// The Gradle and Maven wrappers (`./gradlew build`, `.\gradlew build`, `gradlew.bat build`, `sh ./gradlew build`) build a project when given a build task, as any path is otherwise a program to run: the README of a Fabric mod ends with it, and a README of only that said it showed how to start the mod. Given a run task they start it (`runClient`, `spring-boot:run`), which `runCommands` names.
	/^(?:(?:ba|z)?sh\s+)?(?:\S*[\\/])?(?:mvnw|gradlew)(?:\.bat|\.cmd)?\s+(?!.*(?:\brun(?:Client|Server|Data)?\b|spring-boot:run|exec:java|bootRun))(?:\S+\s+)*?(?:[\w.-]*:)*(?:build|test|install|clean|check|package|assemble)\b/,
	/^(git|cd|cp|mv|mkdir|ls|dir|cat|echo|export|set|source|touch|rm|curl|wget|chmod|sudo|apt|apt-get|brew|choco|winget|dnf|pacman|code|open|nano|vim)\b/,
	// The Windows launcher takes the version first: `py -3.12 -m venv .venv`.
	/^(?:\S*[\\/])?(?:python3?|py)(?:\.exe)?(?:\s+-\d[\d.]*)?\s+-m\s+(venv|pip|virtualenv)\b/,
	/^(?:\S*[\\/])?(?:python3?|py)(?:\.exe)?\s+setup\.py\s+(install|develop|build)\b/,
	// Switching on a virtual environment (`source venv/bin/activate`, `.venv\Scripts\Activate.ps1`) is part of the set-up.
	activation,
	/^(npx|bunx|pnpx)\s+(create|degit)\b/,
	// Adding a package or turning on a package manager, with or without a flag.
	/^deno\s+(add|install)\b/,
	/^gleam\s+add\b/,
	/^corepack\s+(enable|disable|prepare|use)\b/,
	// `ninja -C build` is a build with a flag, not a program named ninja.
	/^ninja\b/,
	// A test is not a start (`python -m unittest discover -s tests -v`, `python -m pytest -q`, `pytest`, `coverage run`), and neither is asking a program its version (`love --version`, `python --version`).
	/^(?:\S*[\\/])?(?:python3?|py)(?:\.exe)?\s+(?:-\w+\s+)*-m\s+(?:unittest|pytest|coverage)\b/,
	/^(?:pytest|coverage)\b/,
	/^\S+\s+(?:--version|-V)\s*(?:#.*)?$/,
	// Utilities, shell built-ins and compilers given flags check, unpack or build (`sha256sum -c`, `xattr -cr`, `tar -xzf`, `read -r -p`, `cc -Isrc`), and any word given a flag was taken for the program: a README of a PDF tool had `read -r -p "Press ENTER"` as its way to start.
	/^(?:sha(?:1|224|256|384|512)?sum|shasum|md5sum|xattr|tar|zip|chown|ln|read|printf|gofmt|stylua|pkg-config|cc|gcc|g\+\+|clang(?:\+\+)?|swiftc)(?=\s|$)/,
];

/** Command lines that start the project. A line also counts when it is any command with flags. */
export const runCommands: readonly RegExp[] = [
	/^(npm|pnpm|yarn|bun)\s+(run\s+)?(start|dev|serve|preview|watch|play)\b/,
	/^(npm|pnpm|yarn|bun)\s+run\s+\S+/,
	// pnpm, Yarn and Bun run a package script written without `run`: `pnpm bot:profile`. A name with a colon is a script, never one of their own commands.
	/^(pnpm|yarn|bun)\s+[a-z][\w-]*:[\w:.-]+/i,
	/^(npx|bunx|pnpx|uvx)\s+\S+/,
	/^(pipx\s+run|uv\s+tool\s+run)\s+\S+/,
	/^(node|deno\s+(run|task)|tsx|ts-node)\s+\S+/,
	/^(?:\S*[\\/])?(python3?|py)(?:\.exe)?\s+\S+/,
	/^(uv|poetry|pipenv|pdm|rye)\s+run\b/,
	/^(flask|streamlit|fastapi)\s+(run|dev)\b/,
	/^(uvicorn|gunicorn|jupyter)\s+\S+/,
	/^(cargo|go|dotnet)\s+run\b/,
	/^java\s+-(jar|cp)\b/,
	// The wrapper has a Windows form (`gradlew.bat`, `mvnw.cmd`), and a Minecraft mod's run tasks are `runClient`, `runServer` and `runData`.
	/^(\.[\\/])?(mvnw?|gradlew?)(\.bat|\.cmd)?\s+.*(spring-boot:run|exec:java|\brun(?:Client|Server|Data)?\b|bootRun)/,
	/^make\s+(run|start|dev|serve)\b/,
	/^(ruby|php|perl|lua|julia|Rscript|bash|sh)\s+\S+/,
	/^bundle\s+exec\b/,
	/^rails\s+(s|server)\b/,
	/^(ng|expo|flutter|vite|next|nuxt|astro|hugo|jekyll|vercel|netlify)\s+(serve|start|run|dev)\b/,
	// More site and app dev servers, and the commands that start a ROS node or launch file.
	/^(gatsby\s+(develop|serve)|remix\s+(dev|vite:dev)|quasar\s+dev|vuepress\s+dev|vitepress\s+(dev|serve)|docusaurus\s+(start|serve))\b/,
	/^(ros2\s+(run|launch)|roslaunch|rosrun)\b/,
	/^(swift|dart|sbt|stack|cabal|lein|gleam|nimble)\s+run\b/,
	/^zig\s+build\s+run\b/,
	// Infrastructure and environment tools that start the project: Terraform, Ansible, Aspire, Nix, Lean.
	/^(terraform|tofu)\s+(apply|plan)\b/,
	/^ansible-playbook\s+\S+/,
	/^aspire\s+run\b/,
	/^(nix\s+run|lake\s+exe)\b/,
	// Compiled languages with a run subcommand or flag: `nim r app.nim`, `nim c -r app.nim`, `dune exec`, `dub run`, `crystal run`.
	/^nim\s+(?:r\b|\w+(?:\s.*)?\s-r\b)/,
	/^(dune\s+exec|dub\s+run|crystal\s+run|shards\s+run|odin\s+run|v\s+run|elm\s+reactor)\b/,
	/^(racket|clj|clojure)\s+\S+/,
	// Command runners: `just up`, `task dev`, `mise run start`.
	/^(just|task|mise\s+run)\s+(run|start|up|dev|serve|server|play|watch)\b/,
	/^mix\s+(phx\.server|run)\b/,
	/^iex\s+-S\s+mix\b/,
	/^elixir\s+\S+/,
	// LÖVE starts a game from its folder or a .love file: `love .`, `love game/`, `love --console .`. Its version check is not a start (see `notRunCommands`).
	/^lovec?(?:\.exe)?\s+\S+/,
	/^(docker|podman)(-compose|\s+compose)?\s+(run|up)\b/,
	// Compose given options first: `docker compose -f docker/dev.yml --profile local up -d`. An option may take a value.
	/^(docker|podman)(?:-compose|\s+compose)(?:\s+-{1,2}[\w-]+(?:=\S+|\s+(?!(?:run|up)\b)[^\s-]\S*)?)+\s+(run|up)\b/,
	// Process managers and local-environment tools that start a project.
	/^pm2\s+start\b/,
	/^ddev\s+(start|launch)\b/,
	// A program in the project's own `bin` folder, written without `./`: `bin/console hello`, `bin/rails server`. Its set-up scripts and database tasks are not a run.
	/^bin[\\/](?!(?:setup|install|bootstrap|build|test|lint|update)\b|(?:rails|rake)\s+db:)\S+/,
	/^\.{0,2}[\\/]\S+/,
	/^[\w.-]+\s+--?[a-z][\w-]*/i,
	// The project's own program given the word that starts it: `xiorbot run`, `mytool serve`. A name of three characters or more, as elsewhere (`ab run` proves nothing). A whole word, so `unzip start.zip` is not one; a name, so a flag in a table of options (`--quiet   run quietly`) is not one; and not the tools that run checks, tasks or deployments for any project.
	/^(?!(?:pre-commit|golangci-lint|gh|gcloud|tox|hatch|nx|turbo|lerna|bazel|mise)\s)[a-z0-9][\w.-]{2,}\s+(run|start|serve)(?=\s|$)/,
];

/**
 * Programs that are tools for building and running other projects, never the project's own
 * command: a README that runs `npm link` three times is not showing a program named npm.
 */
export const genericPrograms: readonly string[] = [
	"npm",
	"npx",
	"pnpm",
	"yarn",
	"bun",
	"node",
	"deno",
	"pip",
	"pip3",
	"pipx",
	"python",
	"python3",
	"py",
	"uv",
	"uvx",
	"poetry",
	"cargo",
	"go",
	"dotnet",
	"java",
	"mvn",
	"gradle",
	"docker",
	"podman",
	"make",
	"cmake",
	"git",
	"sudo",
	"bash",
	"sh",
	// Test, lint and format tools: three `pytest` lines are the project's tests, not its program.
	"pytest",
	"tox",
	"nox",
	"ruff",
	"mypy",
	"black",
	"flake8",
	"pylint",
	"isort",
	"eslint",
	"prettier",
	"jest",
	"vitest",
	"pre-commit",
	// Tools for reaching a machine, not the project's program.
	"ssh",
	"scp",
	"kubectl",
	"helm",
];

/**
 * The run commands that name a known program. The last three of `runCommands` (any path, any program
 * given a flag, any program given `run`, `start` or `serve`) fit too much ordinary text to look for
 * in running prose: `/help` is a chat command.
 */
export const strictRunCommands: readonly RegExp[] = runCommands.slice(0, -3);

/**
 * Command lines that set a project up: installing what it needs, fetching the code, building it.
 * A code block with one of these answers "how do I set it up" wherever it sits in the README.
 */
export const setupCommands: readonly RegExp[] = [
	/^(npm|pnpm|yarn|bun)\s+(install|i|ci|add)\b/,
	/^yarn$/,
	/^(?:\S*[\\/])?(pip3?|pipx)(?:\.exe)?\s+install\b/,
	/^uv\s+(sync|pip\s+install|tool\s+install)\b/,
	/^(poetry|pipenv|pdm)\s+install\b/,
	/^(?:\S*[\\/])?(?:python3?|py)(?:\.exe)?(?:\s+-\d[\d.]*)?\s+-m\s+(venv|pip\s+install)\b/,
	/^(?:\S*[\\/])?(?:python3?|py)(?:\.exe)?\s+setup\.py\s+(install|develop|build)\b/,
	activation,
	/^(conda|mamba|micromamba)\s+activate\b/,
	/^(cargo|go)\s+(build|install|get)\b/,
	/^cargo\s+add\b/,
	/^go\s+mod\s+(download|tidy)\b/,
	/^(bundle|composer|gem)\s+install\b/,
	/^composer\s+(global\s+)?(require|create-project)\b/,
	/^dotnet\s+(restore|build|add\s+package|tool\s+install)\b/,
	/^(\.[\\/])?(mvnw?|gradlew?)(\.bat|\.cmd)?\s+.*\b(install|build|package)\b/,
	/^sbt\s+(compile|package|assembly)\b/,
	/^(make|cmake)\b/,
	/^(swift|zig)\s+build\b/,
	// How a Zig library says to add it to a project: `zig fetch --save <archive>`, then `b.dependency` in build.zig.
	/^zig\s+fetch\b/,
	/^mix\s+(deps\.get|setup)\b/,
	/^(cabal|stack)\s+(install|build|update)\b/,
	/^(opam|luarocks)\s+install\b/,
	// The build and package tools of the smaller compiled and functional languages.
	/^nimble\s+(install|build|setup|develop)\b/,
	/^nim\s+(c|cpp|compile|js)\b/,
	/^dune\s+(build|install|pkg)\b/,
	/^dub\s+(build|fetch)\b/,
	/^(shards\s+(install|build)|crystal\s+build)\b/,
	// `gleam add <package>` is how a Gleam library says to add it to a project, as `cargo add` is for Rust.
	/^gleam\s+(build|deps|add)\b/,
	/^lein\s+(deps|uberjar|install)\b/,
	/^elm\s+(make|install)\b/,
	/^raco\s+(pkg\s+install|make)\b/,
	/^odin\s+build\b/,
	// A command line is cut at `;`, so `-e 'using Pkg; Pkg.instantiate()'` is read as its first part.
	/^julia\b.*(?:\b(?:using|import)\s+Pkg\b|\bPkg\.(?:instantiate|add|develop|build)\b)/,
	/^Rscript\s+-e\s+.*\b(install\.packages|renv::restore|devtools::install\w*)\b/,
	/^(just|task)\s+(init|install|setup|bootstrap|build|deps)\b/,
	/^mise\s+(install\b|run\s+(init|install|setup|bootstrap|build|deps)\b)/,
	/^cpanm\s+\S/,
	/^(conda|mamba|micromamba)\s+(install|env\s+create)\b/,
	/^deno\s+(install|add)\b/,
	// Corepack turns on the package manager a project names; `corepack pnpm install` is read as `pnpm install`.
	/^corepack\s+(enable|prepare|use)\b/,
	/^(\.\/)?bin\/setup\b/,
	/^git\s+clone\b/,
	/^(sudo\s+)?(apt|apt-get|brew|choco|winget|dnf|yum|zypper|snap|flatpak|scoop|port|pkg|apk)\s+(install|add)\b/,
	/^(sudo\s+)?(pacman|yay|paru)\s+-S/,
	/^(sudo\s+)?(dpkg|rpm)\s+-i\b/,
	/^nix(-env\s+-i|\s+profile\s+(install|add))\b/,
	// Nix dev shells and builds, and the infrastructure and dotfile tools that fetch what a project needs before it runs.
	/^(nix\s+(develop|build|shell)|nix-shell|nix-build)\b/,
	/^(terraform|tofu)\s+init\b/,
	/^ansible-galaxy\s+(?:(?:role|collection)\s+)?install\b/,
	/^chezmoi\s+init\b/,
	/^ninja\b/,
	/^lake\s+(build|update)\b/,
	// How a tool for an AI assistant is added: an MCP server, a plugin or an extension.
	/^(claude|codex|gemini|copilot)\s+(?:mcp\s+add|plugin\s+(?:install|marketplace\s+add)|extensions?\s+install)\b/,
	/^scoop\s+bucket\s+add\b/,
	/^helm\s+(install|upgrade)\b/,
	/^kubectl\s+(apply|create)\b/,
	/^rye\s+(sync|add)\b/,
	/^(docker|podman)\s+(build|pull)\b/,
	// A Compose project has no separate install step: this builds its images and starts it.
	/^(docker|podman)(-compose|\s+compose)\s+(build|up)\b/,
	/^(dart|flutter)\s+pub\s+(get|add|global\s+activate)\b/,
	/^arduino-cli\b/,
	/^cargo\s+binstall\b/,
	// NuGet's Package Manager Console in Visual Studio.
	/^install-package\s+\S/i,
	// A one-line installer: a script fetched and handed to a shell. `curl ... | jq` is not one.
	/^(?:sudo\s+)?(?:curl|wget)\b.*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/,
	/^(?:ba|z)?sh\b.*(?:\$\(\s*(?:curl|wget)\b|\b(?:curl|wget)\b[^|]*\|\s*(?:ba|z)?sh\b)/,
	/^(?:irm|iwr|invoke-restmethod|invoke-webrequest)\b.*\|\s*(?:iex|invoke-expression)\b/i,
	/^iex\s*[("].*\b(?:irm|iwr|invoke-restmethod|invoke-webrequest)\b/i,
];

/**
 * Lines of a code block in any language that add the project to another one as a dependency: how a
 * library is set up in a language whose installer is a build file, not a command. Gradle, Maven,
 * sbt, Mill and Scala CLI, Clojure, Julia, R, Cabal, Swift Package Manager, Mix, a Gemfile, and the
 * `module "name" {` block with which a Terraform module is used (its `source` line alone would also
 * match a variable in ordinary code). A line has to name a package (`group:artifact`, a
 * `<dependency>` tag), so ordinary code is not one.
 */
export const dependencyDeclarations: readonly RegExp[] = [
	/^(?:implementation|api|compileOnly|compileOnlyApi|runtimeOnly|testImplementation|testCompileOnly|testRuntimeOnly|annotationProcessor|kapt|ksp|compile|include|shadow|developmentOnly|jarJar|mod(?:Implementation|Api|CompileOnly|CompileOnlyApi|RuntimeOnly|LocalRuntime))\s*\(?\s*['"][\w.-]+:[\w.-]+/,
	/^<dependency>/,
	/^<PackageReference\s+Include=/,
	/^libraryDependencies\s*(?:\+\+?=|:=)/,
	/^addSbtPlugin\(/,
	/^\/\/>\s*using\s+(?:dep|lib|test\.dep)\b/,
	/^(?:ivy|mvn)"/,
	/^\[[\w.-]+\/[\w.-]+\s+"[^"]+"\]/,
	/^[\w.-]+\/[\w.-]+\s*\{:(?:mvn\/version|git\/url)/,
	/^(?:Pkg\.add\(|pkg>\s*add\s|\]\s*add\s)/,
	/^(?:install\.packages|devtools::install_\w+|remotes::install_\w+|pak::pak|pak::pkg_install)\s*\(/,
	/^build-depends:/,
	/^\.package\(\s*url:/,
	/^\{:[a-z_]\w*,\s*"[~><=\s\d.]+"/,
	/^gem\s+['"][\w.-]+['"]/,
	/^module\s+"[\w-]+"\s*\{/,
	/^(?:const\s+\w+\s*=\s*)?b\.dependency\(\s*"[\w.-]+"/,
];

/**
 * Language names GitHub reports that are also ordinary words or single letters, so finding them in
 * a README proves nothing ("go to the settings"). Compared in lower case.
 */
export const ambiguousLanguages: readonly string[] = [
	"c",
	"r",
	"d",
	"v",
	"go",
	"shell",
];

/**
 * What else a README may use to name a language GitHub reports, in lower case, by the language: the
 * words it goes by in text (a .NET README says ".NET" and shows `dotnet add package`, and often
 * never "C#") and the labels of code blocks (a block fenced as `csharp`). Only what a survey of
 * real READMEs showed: 17 of 18 READMEs of C# libraries that failed README-TECH had one of these.
 *
 * A language of `ambiguousLanguages` is named by these alone, never by its bare name: "Go 1.23+" is
 * not matched by "go" but "go install", "golang" and "written in Go" are. Of 60 READMEs of Go
 * command line tools 34 failed README-TECH that way and 53 had one of these forms; of 57 of Shell
 * tools 40 failed and 19 had one (a fence labelled `bash` is not one: it is how any README shows a
 * command); the C and R lists were checked the same way. Words are matched as whole words, in any
 * case, with punctuation as a space ("go.mod" is "go mod").
 */
export const languageAliases: Readonly<
	Record<string, { words: readonly string[]; labels: readonly string[] }>
> = {
	"c#": {
		words: [".NET", "dotnet", "csharp", "unity"],
		labels: ["csharp", "cs"],
	},
	// Engines, frameworks and tools a README names instead of the language (a survey of about 60 READMEs of each, 2026-12-13): 25 of 28 GDScript READMEs flagged here said "Godot", 16 of 18 flagged Unity ones "Unity", 6 of 6 flagged PHP ones "Laravel", 8 of 13 flagged Kotlin ones "Gradle", 5 of 7 flagged Swift ones "Xcode" or "SwiftUI". A bare platform (Android, iOS, a text editor) is not one: it says where the project runs, not what it is made with.
	gdscript: { words: ["godot"], labels: [] },
	kotlin: {
		words: ["gradle", "jetpack compose", "android studio"],
		labels: [],
	},
	swift: {
		words: ["swiftui", "swiftpm", "uikit", "xcode", "xcodegen"],
		labels: [],
	},
	php: { words: ["laravel", "composer", "livewire", "wordpress"], labels: [] },
	// A Dart app names its framework: "A Flutter app" (1 of 52 recent Dart READMEs that failed here said only that; the starter text of `flutter create` is judged before this).
	dart: { words: ["flutter"], labels: [] },
	// A Svelte app is "a SvelteKit app": its framework is how a README names it (2 of 13 recent Svelte READMEs that failed here said "SvelteKit" and nothing else, 2026-12-13).
	svelte: { words: ["sveltekit"], labels: [] },
	// A Solidity README names its toolchain (5 of 8 recent ones that failed here: Foundry, `forge`, Hardhat, OpenZeppelin). Not a bare "forge".
	solidity: {
		words: [
			"foundry",
			"hardhat",
			"openzeppelin",
			"truffle",
			"forge test",
			"forge build",
			"forge script",
			"forge install",
		],
		labels: ["solidity"],
	},
	// GitHub's "HCL" is what Terraform and OpenTofu projects are written in, and their READMEs say the tool, not the language: of the 7 READMEs of recent Terraform projects that failed here and were more than a stub, 6 named Terraform or OpenTofu (3 to 22 times) and none said "HCL" (2026-12-13). Not a bare "tofu": it is also a food.
	hcl: {
		words: ["terraform", "opentofu"],
		labels: ["terraform", "tf"],
	},
	// GitHub's "TSQL" and "PLpgSQL" are the SQL of SQL Server and of PostgreSQL, and a README names the database: of 40 READMEs of recent TSQL projects 19 failed here and 14 of those said "SQL Server"; of 43 PLpgSQL ones 17 failed and 10 said "Postgres" or "PostgreSQL" and 6 "Supabase" (2026-12-13). Not a bare "sql": a MySQL README says it too.
	tsql: {
		words: ["sql server", "t-sql", "mssql", "ssms", "azure sql"],
		labels: ["tsql"],
	},
	plpgsql: {
		words: ["postgres", "postgresql", "pl/pgsql", "psql", "supabase"],
		labels: ["plpgsql", "pgsql"],
	},
	// A hardware description README names the tool that builds or simulates the design (of 40 Verilog, 36 VHDL and 33 SystemVerilog READMEs, 14 failed here and were more than a stub; 10 of those said Vivado, Quartus, Verilator, GHDL or ModelSim and not the language; 2026-12-13). Not "FPGA": it is where the design runs.
	verilog: {
		words: ["vivado", "quartus", "verilator", "iverilog", "icarus verilog"],
		labels: ["verilog"],
	},
	systemverilog: {
		words: [
			"vivado",
			"quartus",
			"verilator",
			"iverilog",
			"icarus verilog",
			"uvm",
		],
		labels: ["systemverilog", "sv"],
	},
	vhdl: { words: ["vivado", "quartus", "ghdl", "modelsim"], labels: ["vhdl"] },
	// GitHub's "Pascal" is also Delphi and Free Pascal code, and a README says the dialect or the IDE (5 of 34 READMEs failed here and were more than a stub; 2 of them said Delphi, Lazarus or FPC; 2026-12-13).
	pascal: {
		words: ["delphi", "lazarus", "free pascal", "fpc"],
		labels: ["pascal"],
	},
	// One of the 3 READMEs of AutoHotkey projects that failed here and were more than a stub said "AHK" and not the name.
	autohotkey: { words: ["ahk"], labels: ["autohotkey", "ahk"] },
	// A LÖVE game says "LÖVE" or "Love2D" and often never "Lua" (7 of 49 recent READMEs of Lua projects with the `love2d` topic failed here, 6 of them named LÖVE or Love2D). Not a bare "love".
	lua: { words: ["love2d", "löve"], labels: ["lua"] },
	// GitHub's "mcfunction" is what a Minecraft data pack is written in, and its README says "data pack" and rarely the language: of 28 READMEs of recent mcfunction projects (2026-12-17) 19 failed here and 12 of those named a data pack. A fence labelled `mcfunction` needs no label here: the language's own name already counts.
	mcfunction: { words: ["data pack", "datapack"], labels: [] },
	// GitHub's "Luau" is what a Roblox game is written in, and its README names Roblox or Rojo, the tool that builds the place: of 26 READMEs of recent Luau projects (2026-12-17) 6 failed here and 4 of those said one of these (the other two are a one-character stub and a widget for a Linux desktop).
	luau: { words: ["roblox", "rojo"], labels: [] },
	// GitHub's "Vim Script" is the language of a Vim or Neovim plugin and of the dotfiles that configure one, and the README says the editor: of 38 READMEs of recent Vim Script projects (2026-12-17) 34 failed here, 27 of those were more than a stub and 23 of the 27 said "Vim" (Neovim and nvim came with it).
	"vim script": { words: ["vim", "neovim", "nvim"], labels: [] },
	// GitHub's "Emacs Lisp" is what an Emacs package or configuration is written in, and its README says "Emacs" (11 of the 12 recent ones that failed here and were more than a stub; 7 said "elisp").
	"emacs lisp": { words: ["emacs", "elisp"], labels: [] },
	// GitHub's "ShaderLab" is the language of a Unity shader, and 6 of the 9 recent READMEs that failed here and were more than a stub said "Unity"; GitHub's "GDShader" is a Godot shader, and 7 of 10 said "Godot" (2026-12-17). A bare "shader" is not one: it is what the file is, not what it is made for.
	shaderlab: { words: ["unity"], labels: [] },
	gdshader: { words: ["godot"], labels: [] },
	// GitHub's "Blade" is Laravel's template language, and a Laravel app's README says "Laravel": all 29 recent READMEs that failed here and were more than a stub (2026-12-17). It also names PHP, which a Blade app has as well, so a README that says "Laravel" names both.
	blade: { words: ["laravel"], labels: [] },
	// GitHub's "Ren'Py" is what a visual novel is written in, and a README often spells the engine without its apostrophe: of 17 READMEs of recent Ren'Py projects (2026-12-17) 1 failed here for it ("I made this project using renpy"; the other four that failed were stubs or never named the engine), and none of 13 older ones did.
	"ren'py": { words: ["renpy"], labels: [] },
	// GitHub's "Common Lisp": a README says "Lisp", names its implementation (SBCL) or its tools (Quicklisp, ASDF), and fences its code as `lisp` (a survey of 24 READMEs, 2026-12-13).
	"common lisp": {
		words: ["lisp", "sbcl", "quicklisp", "asdf"],
		labels: ["lisp", "common-lisp", "commonlisp"],
	},
	// "C++" is looked for as written (see `namesUsed`); these are what it is called without the symbols.
	"c++": {
		words: ["cpp", "cplusplus", "c plus plus"],
		labels: ["cpp", "c++", "cxx", "hpp"],
	},
	// GitHub's names for what a README calls by a shorter word: 14 of 21 READMEs of notebook projects that failed here said "notebooks" or "Jupyter", 10 of 21 of Dockerfile ones said "Docker".
	"jupyter notebook": {
		words: ["jupyter", "notebook", "notebooks", "ipynb", "colab"],
		labels: [],
	},
	dockerfile: {
		words: ["docker", "docker compose"],
		labels: ["dockerfile", "docker"],
	},
	go: {
		words: [
			"golang",
			"go install",
			"go build",
			"go run",
			"go get",
			"go test",
			"go mod",
			"go module",
			"go modules",
			"written in go",
			"built with go",
			"built in go",
			"made with go",
			"made in go",
			"pure go",
			"go cli",
			"go library",
			"go package",
			"go program",
			"go binary",
			"go codebase",
			"go toolchain",
			"go standard library",
			"requires go",
			"needs go",
		],
		labels: ["go", "golang", "gomod"],
	},
	shell: {
		words: [
			"bash script",
			"bash scripts",
			"shell script",
			"shell scripts",
			"shell scripting",
			"zsh",
			"written in bash",
			"written in shell",
			"pure bash",
			"pure shell",
			"pure posix",
			"posix shell",
			"shellcheck",
		],
		labels: [],
	},
	c: {
		words: [
			"c99",
			"c11",
			"c17",
			"c23",
			"ansi c",
			"gcc",
			"clang",
			"cmake",
			"makefile",
			"written in c",
			"c library",
			"c language",
			"c compiler",
			"c project",
			"c code",
			"c program",
			"c standard library",
			"libc",
		],
		labels: ["c", "h"],
	},
	r: {
		words: [
			"cran",
			"rstudio",
			"r package",
			"r packages",
			"r markdown",
			"rmarkdown",
			"tidyverse",
			"ggplot2",
			"install packages",
			"devtools",
			"renv",
			"written in r",
			"r script",
			"r scripts",
			"r code",
			"r language",
		],
		labels: ["r", "rmd"],
	},
	// The V language is "vlang" and its commands are `v run` and `v install` (all 8 of 8 recent V READMEs, 6 of which failed here, said one of them; 2 fenced their code as `v`). A mod file is "v.mod", read as "v mod".
	v: {
		words: [
			"vlang",
			"v lang",
			"v language",
			"v programming language",
			"v run",
			"v build",
			"v install",
			"v test",
			"v fmt",
			"v mod",
			"vpm",
			"pure v",
			"written in v",
			"built with v",
			"made with v",
		],
		labels: ["v", "vlang"],
	},
};

/**
 * Wordings of a step, in a list under a set-up heading, that starts the project: the way the README
 * of something that is installed and then switched on (a Home Assistant add-on) says how to run
 * it. "Install X and start it", "Start the app", "press Start", "select Start, then Open web UI".
 * "Start" in front of a word that makes it something else (the Start menu, "start by", "start
 * with", "get started") is not one, and neither is "run", which is as often the installer
 * ("download it and run it") as the project, nor "open the web UI": a product called Open WebUI
 * has that name in its READMEs.
 */
export const startStepPatterns: readonly RegExp[] = [
	// The verb with what it starts: "start it", "launch the app", "start the Gitea Runner add-on".
	/\b(?:start|launch)\s+(?:it|the\s+(?:[\w.-]+\s+){0,3}?(?:app|add-?on|service|server|container|bot|program|application|daemon|software|stack)s?)\b/i,
	// A button: "press Start", "select Start, then ...", "click Install, then Start".
	/\b(?:(?:select|press|click|tap|choose|hit)\s+(?:the\s+)?|then\s+)(?:start|launch)\b(?!\s+(?:menu|page|screen|by|with|here|over))/i,
	// "Run the app": run names what it starts only with a noun of its own ("run it" is as often an installer, and
	// "run the tests", "run the server's tests", "run the migrations" start nothing).
	/\brun\s+the\s+(?:[\w.-]+\s+){0,2}?(?:app|add-?on|service|server|container|bot|program|application|daemon|software|stack)s?\b(?!['’]|\s+(?:tests?|specs?|suite|checks?|linter|build))/i,
];

/**
 * The actions of installing by hand, in groups of words for the same kind of action. A library that
 * is installed by copying its folder (an Arduino or CircuitPython library) has no command to show, so
 * its install section says what to do in a sentence: "download the library, paste it into the
 * libraries folder, then open an example". A sentence with actions of two different groups is the
 * steps written as prose. "Install" and "open" are in no group: "open the Add-On Explorer and
 * install it" names a place to click, not what to do with files.
 */
export const handInstallActions: readonly RegExp[] = [
	// Get the files.
	/\b(?:download|clone|fetch|grab)(?:s|ed|ing)?\b/i,
	// Unpack them.
	/\b(?:unzip|un-zip|uncompress|decompress|extract|unpack)(?:s|ed|ing)?\b/i,
	// Put them where the program looks.
	/\b(?:copy|paste|drag|drop|move|place|put)(?:s|ed|ing)?\b/i,
];

/**
 * How a README says that nothing has to be installed first: "No install.", "Nothing to install",
 * "No installation needed", "No dependencies to install". Only what says so outright: "zero
 * dependencies" describes a project, and does not say how it is got.
 */
export const noInstallStatements: readonly RegExp[] = [
	/\bno[- ]install\b/i,
	/\bnothing (?:needs? to be |is needed to |to )install(?:ed)?\b/i,
	/\bno installation (?:is )?(?:needed|required|necessary)\b/i,
	/\bno (?:set-?up|dependencies|packages) (?:is |are )?(?:needed|required|to install)\b/i,
];

/**
 * How a README tells the reader to start a page from its own files: "Open `index.html` in a
 * browser", "Double-click index.html", "open the file docs/demo.html". The verb comes straight
 * before the name of an HTML file (with at most "up", "the" and "file" between), so "open an issue
 * if index.html is missing" is not one.
 */
export const opensPageStatements: readonly RegExp[] = [
	/\b(?:open|opens|opening|double[- ]?click(?:ing)?)\s+(?:up\s+)?(?:the\s+)?(?:file\s+)?[`"']?[\w./-]*\.html?\b/i,
];

/**
 * How a README says that the project has no packages to get: "Standard library only", "No
 * third-party packages", "Zero dependencies", "dependency-free". A project that says so has nothing
 * to list in a requirements file.
 */
export const noDependencyStatements: readonly RegExp[] = [
	/\b(?:python )?standard[- ]library only\b/i,
	/\bstdlib only\b/i,
	/\bonly (?:the )?(?:python |ruby |node(?:\.js)? )?standard library\b/i,
	/\b(?:no|zero)[- ](?:external |third[- ]party |runtime )?(?:dependenc(?:y|ies)|packages|libraries)\b/i,
	/\bdependency[- ]free\b/i,
];

/**
 * A sentence that also talks about trying the project somewhere other than the reader's own machine
 * ("Try it online, no installation: ..."): what it says about installing is not about running it
 * here.
 */
export const triedElsewhere =
	/\b(?:online|in\s+(?:the|your)\s+browser|cloud|hosted|live\s+demo|demo)\b|https?:\/\//i;

/**
 * Words in the text of a link that make it a pointer to the project's own instructions: "see the
 * [documentation](...)", "the [setup guide](...)". A link to a tool ("[Node.js](...)") has none.
 */
export const stepsLinkWords: readonly string[] = [
	"documentation",
	"docs",
	"guide",
	"guides",
	"wiki",
	"tutorial",
	"tutorials",
	"instructions",
	"handbook",
	"manual",
	"manuals",
	"walkthrough",
];

/**
 * Words of a heading, besides those of `stepsLinkWords`, that make its section where a README sends
 * the reader to learn how to use the project: its quick start.
 */
export const quickstartHeadingWords: readonly string[] = [
	"quick start",
	"quickstart",
	"getting started",
	"get started",
];

/** A page of a repository on GitHub (a file, a folder or the wiki): where a README may send a reader for the steps. */
export const githubRepositoryPage =
	/^https?:\/\/(?:www\.)?github\.com\/[^/\s]+\/[^/\s]+\/(?:blob|tree|wiki)(?:[/?#]|$)/i;

/**
 * A file every project has that says something other than how to set it up: the license, the
 * changelog, who wrote it. A link to one is never a pointer to the steps, whatever its extension.
 */
export const notInstructionFile =
	/(?:^|\/)(?:license|licence|copying|notice|changelog|changes|history|authors|contributors|credits?|acknowledg(?:e)?ments?|architecture|roadmap|privacy(?:[-_]policy)?|terms(?:[-_]of[-_](?:service|use))?|code[-_]of[-_]conduct|security|funding|sponsors?)(?:\.[a-z]+)?$/i;

/**
 * What a link to a path in the repository may name to be a pointer to written steps: a folder, a
 * file with no extension (`INSTALL`), or a text, Markdown, reStructuredText, AsciiDoc, HTML or PDF
 * page. A source file or a picture is not instructions.
 */
export const instructionPath =
	/(?:^|\/)[^/.]*$|\.(?:md|markdown|mdx|txt|rst|adoc|asciidoc|org|html?|pdf)$/i;

/**
 * A line like `API_KEY=your-key-here` or `export TOKEN=...`: a README code block with one shows a
 * setting with an example value, which is what REPRO-ENV asks for.
 */
export const envAssignment =
	/^\s*(?:export\s+|-\s+)?[A-Z][A-Z0-9_]*\s*=|(?:^|\s)(?:-e|--env)[\s=]+[A-Za-z_]\w*=/m;
