import type { ProjectType } from "../model/project-type.ts";
import type { UrlKind } from "../model/url.ts";
import {
	addOnFolderFiles,
	addOnRepositoryFile,
	addOnTopics,
	hacsFile,
	integrationManifest,
} from "./home-assistant.ts";

/**
 * What a signal looks at. Paths are lower case. `dependency` names are the dependencies of the
 * package manifests that were read (the keys of a `package.json`, the words of other manifests).
 */
export type SignalTest =
	| { path: RegExp }
	/** No path of the repository matches: for a signal that argues against a type by something missing. */
	| { noPath: RegExp }
	/** At least this many paths match: for a file that means something only when the repository holds several (a pack for each game version). */
	| { pathCount: { path: RegExp; atLeast: number } }
	/** One folder (the top is one) holds a file whose name matches each of these: for files that only mean something side by side. */
	| { together: readonly RegExp[] }
	/** A name among the words of the manifests, which are searched word by word (every manifest but a `package.json`): for names of the other ecosystems. */
	| { dependency: readonly string[] }
	/**
	 * A package of a `package.json` (its dependencies, dev dependencies, peer and optional ones). For
	 * the names only npm has: searched among the words of a `Package.swift`, a `Cargo.toml` or a
	 * `.csproj`, an npm name that is an ordinary word (`next`, `three`) is found in a sentence.
	 */
	| { npm: readonly string[] }
	| { manifestText: { file: RegExp; contains: RegExp } }
	| { readme: readonly string[] }
	/** A phrase whose words vary ("desktop Git client"), which a list of whole phrases cannot name. */
	| { readmePattern: RegExp }
	/** A term in the README's title, tagline, opening paragraph or a heading: what the project says it is, not something it names in passing. */
	| { readmeIntro: readonly string[] }
	/**
	 * A pattern in the README's title, tagline and opening paragraph (its headings name sections, not the
	 * project): for what the project says it *is*, which a word cannot tell from what it is made with.
	 */
	| { openingPattern: RegExp }
	| { topic: readonly string[] }
	/** The Playable URL's host is this host or one of its subdomains. */
	| { host: string }
	| { service: readonly string[] }
	| { urlKind: UrlKind }
	/** The name of a file attached to a release. */
	| { asset: RegExp }
	/** The name of a file that a README link takes from the project's own releases (`github.com/<owner>/<repo>/releases/download/<tag>/<file>`, or `releases/latest/download/<file>`). A link to another project's release is no sign. */
	| { releaseLink: RegExp }
	/** A language that is at least 15 percent of the code, as GitHub names it. */
	| { language: readonly string[] }
	/** The Code URL is a pull request. */
	| { pull: true }
	/** The README shows a command that is not a package runner, given flags: `mytool --verbose`. */
	| { usageFlags: true }
	/** The README runs a script of the repository and gives it a flag or an argument: `python3 tool.py <repo> --budget 1k`. */
	| { scriptCommand: true }
	/** This does not hold: for a signal that needs a word to be absent. */
	| { not: SignalTest }
	/** Every one of these holds. */
	| { all: readonly SignalTest[] }
	/** At least one of these holds. */
	| { any: readonly SignalTest[] };

export type SignalRule = {
	type: ProjectType;
	/** 1 a hint, 2 weak, 3 medium, 4 strong, 6 decisive; negative to argue against a type. */
	points: number;
	why: string;
	test: SignalTest;
	/**
	 * Counts only when no type scored enough without it: a sign that settles a project nothing else
	 * typed, and never one that moves a type the other signs settled.
	 */
	fallback?: true;
};

/** A type is detected from this many points. */
export const minimumScore = 3;
/** A second type is detected when it scores at least this share of the best one. */
export const secondaryShare = 0.5;
/**
 * ...and at least this many points: a type with one weak sign (a phrase in the README) beside a
 * clear one is more often a mention than a second kind of project.
 */
export const secondaryMinimum = 4;
/** One type with this many points is a high-confidence detection. */
export const highScore = 6;

/** Types that make others redundant: a web game is a web app by nature, a pull request is not the project. */
export const absorbs: Partial<Record<ProjectType, readonly ProjectType[]>> = {
	"game-web": ["web-app"],
	contribution: [
		"web-app",
		"game-web",
		"game-download",
		"game-platform",
		"game-roblox",
		"mobile-app",
		"desktop-app",
		"cli",
		"library",
		"browser-extension",
		"bot",
		"mod-plugin",
		"docker-image",
		"low-level",
		"self-hosted",
		"hardware",
	],
};

const npmWebFrameworks = [
	"react",
	"react-dom",
	"vue",
	"svelte",
	"next",
	"nuxt",
	"astro",
	"@angular/core",
	"solid-js",
	"preact",
	"vite",
	"express",
	"koa",
	"fastify",
	"hono",
];
const otherWebFrameworks = [
	"flask",
	"django",
	"fastapi",
	"streamlit",
	"gradio",
	"sinatra",
	"rails",
];
const gameLibraries = [
	"phaser",
	"pixi.js",
	"three",
	"babylonjs",
	"@babylonjs/core",
	"kaboom",
	"kaplay",
	"excalibur",
	"p5",
	"melonjs",
	"matter-js",
];
const dockerfile = /(^|\/)dockerfile([._-][\w.-]+)?$|\.dockerfile$/;
/** A source file of a program or a page, outside the folders of examples, tests and documents. */
const applicationCode =
	/^(?!(?:.*\/)?(?:examples?|samples?|tests?|docs?)\/).*\.(?:js|mjs|cjs|jsx|ts|tsx|py|go|rs|java|kt|cs|php|rb|c|cc|cpp|h|hpp|swift|dart|lua|vue|svelte|ex|exs|scala|hs|html)$/;
/** The extension build tools that generate `manifest.json` instead of keeping one in the repository. */
const manifestBuilders = ["wxt", "plasmo", "@crxjs/vite-plugin"];
const romFiles = /\.(gb|gbc|gba|nes|sfc|smc|nds|rom)$/;
const installers =
	/\.(exe|msi|dmg|pkg|appimage)$|(win|windows|mac|macos|osx|linux)[^/]*\.(zip|tar\.gz|7z)$/;
/** The name of a file a person runs to install a program: what a README's download button links. */
export const installerFile = /\.(exe|msi|dmg|pkg|appimage)$/;
/**
 * A README that presents a Mac program: a menu bar app, a Mac or macOS app, a disk image, notarisation,
 * "for macOS". An Xcode project is a Mac app as often as a phone app, and a Mac README that names no
 * phone platform (iOS, iPhone, iPad, TestFlight, Android) is the only evidence the file list gives no
 * sign of. "Requires macOS 14" is not among the phrases: a Swift library, a framework or a tool for the
 * command line says it too.
 */
const macAppPattern =
	/\bmenu[ -]?bar\b|\bmac(?:os)?[ -]app(?:lication)?\b|\bnative mac(?:os)?\b|\bfor (?:an? )?mac(?:os)?\b|\bdmg\b|\bnotari[sz]\w*|\bgatekeeper\b/i;
/**
 * What a README says of a Mac program that is one itself: "a menu bar app", "a native macOS app".
 * "For macOS", a disk image or notarisation are also said of a command line tool, which would be
 * typed a desktop app for them, so they only argue against a phone app (an Xcode project argued for it).
 */
const macAppSelfDescription =
	/\bmenu[ -]?bar (?:app|utility|widget|extra)\b|\bmac(?:os)?[ -]app(?:lication)?\b(?! store)|\bnative mac(?:os)? (?:app|application)\b/i;
const phonePlatformPattern =
	/\b(?:ios|ipados|iphone|ipad|watchos|testflight|android)\b/i;
const noPhonePlatform = {
	not: { readmePattern: phonePlatformPattern },
} as const satisfies SignalTest;
const macProgram = {
	all: [{ readmePattern: macAppPattern }, noPhonePlatform],
} as const satisfies SignalTest;
const macAppDescribed = {
	all: [{ readmePattern: macAppSelfDescription }, noPhonePlatform],
} as const satisfies SignalTest;
/** Languages whose programs run on a computer: a game in one of them, with no web page, is played from a download. */
const computerLanguages = [
	"Python",
	"Java",
	"Kotlin",
	"C#",
	"C++",
	"C",
	"Rust",
	"Go",
	"Lua",
	"GDScript",
	"Zig",
];
/**
 * Repository topics by which a project says it is a tool for making, running or hosting games, or
 * for one game (a plugin, a save editor, an overlay, a dedicated server), not a game.
 */
const gameToolTopics = [
	"game-engine",
	"game-framework",
	"gameframework",
	"game-library",
	"game-launcher",
	"modding",
	"game-server",
	"dedicated-server",
	"server-hosting",
	"rcon",
	"rust-plugin",
	"oxide",
	"umod",
	"game-tools",
	"game-overlay",
	"save-editor",
	"mod-manager",
	"modpack",
];
/** What a tool for games is: "a framework for...", "a 2D game engine", "a launcher". */
const gameToolNouns =
	"engine|framework|library|toolkit|sdk|extension|launcher|utilities";
/** The words that begin what a game is made with, where a description of what it is ends. */
const madeWithWords =
	"using|with|in|built|written|made|based|powered|via|by|on";
/**
 * A line of the README's opening says the project is a tool for games: "a" or "an", at most five words
 * that are neither "game" nor the start of "made with", an optional "game", then the tool ("a lightweight
 * 2D game engine", "egriden is a framework for the Ebitengine game engine"). The line starts with it, or
 * with a name of up to three words and "is" or "are": a sentence further on ("StdDraw is a Java library")
 * is about something the project uses. A game's opening that names its engine ("a game built with the
 * Ursina engine") does not match.
 */
const gameToolOpening = new RegExp(
	`^(?:(?:[^\\s.!?]+\\s+){0,3}(?:is|are)\\s+)?an?\\s+(?:(?!(?:games?|${madeWithWords})\\b)[\\w+#.,'\\u2019-]+\\s+){0,5}(?:games?\\s+)?(?:${gameToolNouns})\\b`,
	"im",
);
const pcbFiles =
	/\.(kicad_pro|kicad_sch|kicad_pcb|schdoc|pcbdoc|epro2?|eprj2?|brd|fzz)$/;
const keyboardFirmware =
	/(^|\/)(keymap\.c|rules\.mk|west\.yml)$|\.keymap$|(^|\/)kmk\//;
/**
 * Where a tool keeps the boards it shows or tests itself with: a PCB checker's demo board, an agent
 * skill's templates. Not `cases`, which is as often a folder of enclosures.
 */
const sampleFolders = "(?:examples?|samples?|templates?|tests?)";
/** A path that matches `pattern` and is not under a folder of samples: a file of the project itself. */
function outsideSamples(pattern: RegExp): RegExp {
	return new RegExp(`^(?!(?:.*/)?${sampleFolders}/).*(?:${pattern.source})`);
}
/**
 * An agent skill that the repository ships (`SKILL.md` at the top, in `skills/` or in a plugin). One in
 * a hidden folder (`.claude/skills/`, `.agents/skills/`) is a skill the project uses: macropads and
 * light meters keep those for the agent that helped build them.
 */
const shippedSkill = /^(?!(?:.*\/)?\.[^/]+\/).*(?:^|\/)skill\.md$/;
/** The manifest the Arduino Library Manager reads, at the top of a library. */
const arduinoLibraryManifest = /^library\.properties$/;

/**
 * One Home Assistant add-on in a repository with no `repository.yaml`: the add-on's own files side by
 * side, in a folder or at the top. A repository that has the file is judged by it, not twice.
 */
const singleAddOn = {
	all: [{ together: addOnFolderFiles }, { noPath: addOnRepositoryFile }],
} as const satisfies SignalTest;

/** Words by which a README speaks of self-hosting. */
const selfHostedWords = [
	"self-hosted",
	"self hosted",
	"self-host",
	"your own server",
	"homelab",
] as const;

/**
 * In the title, the opening or a heading the same words count, and so does "Self-hosting" as a
 * heading ("self-host" in a list of words matches only that whole word). Said anywhere, "self-hosting"
 * is not a sign: it would type a web app with a section on running it yourself as self-hosted
 * software, which has a required rule of its own.
 */
const selfHostedIntroWords = [...selfHostedWords, "self-hosting"] as const;

/**
 * Phrases by which a README says its project is a plugin for Roblox Studio, not a game. "The Rojo
 * Studio plugin", which a game's set-up asks for, is not among them.
 */
const robloxPluginPhrases = [
	"roblox studio plugin",
	"plugin for roblox studio",
	"studio plugin for roblox",
] as const;

/** Repository topics by which a project says it is a plugin for Roblox Studio (a README that is only a license note says nothing). */
const robloxPluginTopics = [
	"roblox-studio-plugin",
	"roblox-plugin",
	"studio-plugin",
] as const;

export const typeSignals: readonly SignalRule[] = [
	// web-app
	{
		type: "web-app",
		points: 3,
		why: "an index.html at the top of the repository",
		test: { path: /^index\.html$/ },
	},
	{
		type: "web-app",
		points: 2,
		why: "an index.html in a public, docs, dist, web or src folder",
		test: { path: /^(public|docs|dist|www|web|static|src)\/index\.html$/ },
	},
	{
		type: "web-app",
		points: 3,
		why: "a web framework in the dependencies",
		test: {
			any: [{ npm: npmWebFrameworks }, { dependency: otherWebFrameworks }],
		},
	},
	// A Swift program's own website (a Next.js or Astro site in `site/` or `website/`) names a web framework and says nothing of the program. Only for Swift: in other languages such a folder is as often the app's own front end.
	{
		type: "web-app",
		points: -3,
		why: "the web framework is in a website folder, and the code is mostly Swift",
		test: {
			all: [
				{ language: ["Swift"] },
				{ not: { path: /^package\.json$/ } },
				{ path: /^(site|website|www|landing|web)\/package\.json$/i },
			],
		},
	},
	// The server frameworks of the other ecosystems: their manifests are not read for package names, so each is named in its own file.
	{
		type: "web-app",
		points: 4,
		why: "Phoenix in mix.exs",
		test: {
			manifestText: { file: /(^|\/)mix\.exs$/, contains: /\{:phoenix\s*,/ },
		},
	},
	{
		type: "web-app",
		points: 4,
		why: "Rails or Sinatra in the Gemfile",
		test: {
			manifestText: {
				file: /(^|\/)gemfile$/i,
				contains: /^\s*gem\s+['"](rails|sinatra|hanami)['"]/m,
			},
		},
	},
	{
		type: "web-app",
		points: 4,
		why: "Laravel in composer.json",
		test: {
			manifestText: {
				file: /composer\.json$/,
				contains: /"laravel\/framework"/,
			},
		},
	},
	{
		type: "web-app",
		points: 3,
		why: "Laravel's artisan file at the top of the repository",
		test: { path: /^artisan$/ },
	},
	{
		type: "web-app",
		points: 4,
		why: "an ASP.NET or Blazor project file",
		test: {
			manifestText: {
				file: /\.csproj$/,
				contains:
					/Microsoft\.NET\.Sdk\.(Web|BlazorWebAssembly)|Microsoft\.AspNetCore/,
			},
		},
	},
	{
		type: "web-app",
		points: 4,
		why: "Spring Boot's web starter in the build file",
		test: {
			manifestText: {
				file: /(pom\.xml|build\.gradle(\.kts)?)$/,
				contains: /spring-boot-starter-(web|webflux)/,
			},
		},
	},
	// Servers only: a client library of the same family (`servant-client`, `http4s-client`) is not a web app.
	{
		type: "web-app",
		points: 4,
		why: "a Haskell web framework in the cabal or hpack file",
		test: {
			manifestText: {
				file: /\.cabal$|(^|\/)package\.yaml$/,
				contains:
					/(?<![\w-])(servant-server|yesod(-[\w-]+)?|scotty|spock|snap(-[\w-]+)?|ihp)(?![\w-])/i,
			},
		},
	},
	{
		type: "web-app",
		points: 4,
		why: "a Scala web framework in build.sbt",
		test: {
			manifestText: {
				file: /(^|\/)build\.sbt$/,
				contains:
					/\bPlay(Scala|Java)\b|http4s-(ember-server|blaze-server|jetty-server|netty-server|server|dsl)\b|\b(akka|pekko)-http\b|\bzio-http\b/,
			},
		},
	},
	{
		type: "web-app",
		points: 4,
		why: "a Clojure web library in deps.edn or project.clj",
		test: {
			manifestText: {
				file: /(^|\/)(deps\.edn|project\.clj)$/,
				contains:
					/\bring\/ring-|\[ring\b|\blein-ring\b|\bcompojure\b|\breitit\b|\bpedestal\b|\bhttp-kit\b/,
			},
		},
	},
	{
		type: "web-app",
		points: 4,
		why: "a ClojureScript build for the browser in shadow-cljs.edn",
		test: {
			manifestText: {
				file: /(^|\/)shadow-cljs\.edn$/,
				contains: /:target\s+:browser\b/,
			},
		},
	},
	{
		type: "web-app",
		points: 2,
		why: "the Playable URL is a web page",
		test: { urlKind: "hosted" },
	},
	{
		type: "web-app",
		points: 2,
		why: "a templates folder of HTML pages, the shape of a server-rendered web app",
		test: { path: /(^|\/)templates\/[^/]+\.html$/ },
	},
	{
		type: "web-app",
		points: 1,
		why: "a repository topic about websites",
		test: { topic: ["website", "web-app", "webapp", "frontend", "pwa", "spa"] },
	},
	{
		type: "web-app",
		points: 2,
		why: "a repository topic about running in the browser (WebAssembly, Blazor, Uno Platform), which a cross-platform app has beside its app builds",
		test: {
			topic: ["wasm", "webassembly", "blazor", "uno-platform", "unoplatform"],
		},
	},
	{
		type: "web-app",
		points: -3,
		why: "a mobile framework in the dependencies, so the web framework is not the product",
		test: { npm: ["react-native", "expo", "@capacitor/core"] },
	},
	{
		type: "web-app",
		points: -3,
		why: "a desktop framework in the dependencies, so the web framework is not the product",
		test: { npm: ["electron", "@tauri-apps/api", "@tauri-apps/cli"] },
	},

	{
		type: "web-app",
		points: 2,
		why: "the README builds the project for the web",
		test: { readme: ["flutter build web", "flutter run d chrome"] },
	},

	// game-web
	{
		type: "game-web",
		points: 2,
		why: "the README talks about a game",
		test: { readme: ["game", "games", "gameplay", "arcade"] },
	},
	{
		type: "game-web",
		points: 3,
		why: "a browser game library in the dependencies",
		test: { npm: gameLibraries },
	},
	{
		type: "game-web",
		points: 3,
		why: "a repository topic about browser games",
		test: {
			topic: ["html5-game", "browser-game", "javascript-game", "web-game"],
		},
	},
	// A general games topic is put on games for a download as often as on games for the browser, so it
	// counts for the web only beside a sign of the web: a page, a browser game library or itch.io.
	{
		type: "game-web",
		points: 3,
		why: "a repository topic about games, beside an index.html, a browser game library or an itch.io page",
		test: {
			all: [
				{ topic: ["game", "games", "gamedev", "game-development"] },
				{
					any: [
						{ path: /(^|\/)index\.html$/ },
						{ npm: gameLibraries },
						{ host: "itch.io" },
					],
				},
			],
		},
	},
	// A page with a script called game.js (or a folder of game pages) is a game, not a site; the README's "game" is only 2.
	{
		type: "game-web",
		points: 3,
		why: "a game script (game.js, game.ts or a game or games folder of scripts or pages) beside an index.html",
		test: {
			all: [
				{ path: /(^|\/)index\.html$/ },
				{
					path: /(^|\/)game\.(?:m?js|jsx|tsx?)$|(^|\/)games?\/[^/]+\.(?:html|m?js|ts)$/,
				},
			],
		},
	},
	{
		type: "game-web",
		points: 2,
		why: "the Playable URL is an itch.io page",
		test: { host: "itch.io" },
	},
	{
		type: "game-web",
		points: 3,
		why: "a web export of a Godot or Unity game",
		test: { path: /(^|\/)index\.(pck|wasm)$|\.unityweb$/ },
	},

	// A game engine project is played from a download unless it ships a web export (the signal above):
	// the README's "game" and a games topic say nothing about the browser for one.
	{
		type: "game-web",
		points: -3,
		why: "a Godot, Unity or Unreal project, which is played from a download unless it has a web export",
		test: {
			path: /(^|\/)project\.godot$|(^|\/)projectsettings\/projectversion\.txt$|\.uproject$/,
		},
	},

	// game-download
	{
		type: "game-download",
		points: 4,
		why: "a Godot project file",
		test: { path: /(^|\/)project\.godot$/ },
	},
	{
		type: "game-download",
		points: 4,
		why: "a Unity project",
		test: {
			path: /(^|\/)projectsettings\/projectversion\.txt$|^assets\/.*\.unity$/,
		},
	},
	{
		type: "game-download",
		points: 4,
		why: "an Unreal Engine project file",
		test: { path: /\.uproject$/ },
	},
	{
		type: "game-download",
		points: 2,
		why: "a game build or installer attached to a release",
		test: { asset: installers },
	},
	// A game made from source with a game library has no engine project file to show it. One point on
	// purpose: with the README's two for a game it types a project that has no type, and it can never
	// add a second type (that takes four) to a tool or a library for the same framework.
	{
		type: "game-download",
		points: 3,
		why: "a LÖVE game: conf.lua and main.lua at the top",
		test: { all: [{ path: /^conf\.lua$/ }, { path: /^main\.lua$/ }] },
	},
	// A Ren'Py visual novel (the engine Hack Club's Storyboard recommends) has the files the launcher
	// creates, options.rpy and gui.rpy, in its game folder. Of 13 saved Ren'Py repositories 5 have both
	// and are games; the other 8 are tools, libraries and translations for Ren'Py, and have neither.
	{
		type: "game-download",
		points: 3,
		why: "a Ren'Py project: options.rpy and gui.rpy side by side, which Ren'Py's launcher creates",
		test: { together: [/^options\.rpy$/, /^gui\.rpy$/] },
	},
	{
		type: "game-download",
		points: 1,
		why: "a library for games on a computer in a manifest, beside a program to start",
		test: {
			all: [
				{
					manifestText: {
						file: /(^|\/)(requirements\.txt|pyproject\.toml|cargo\.toml|cmakelists\.txt|build\.gradle(\.kts)?|go\.mod|[^/]+\.csproj|build\.zig\.zon)$/,
						contains:
							/\b(pygame(-ce)?|pyglet|arcade|ursina|panda3d|macroquad|bevy|ggez|sfml|raylib|monogame|libgdx|ebiten)\b/i,
					},
				},
				{
					path: /^(src\/|[^/]+\/)?(main\.(rs|py|go|cpp|cc|c)|run\.py|program\.cs|game1\.cs)$/,
				},
			],
		},
	},
	// The README's "game" is 2 points for a game in the browser as well as for a download, so a Python game with no
	// requirements.txt, or a program that is not called main.py, had no type at all: 11 of 20 recent Python games
	// (2026-12-17). The README's opening saying it is a game, in a language that runs on a computer and with no web
	// page, is a point more, but only for a project that nothing else typed: beside another type's signs it moved a
	// MonoGame helper library, a Roblox game and a data pack to a game for download.
	{
		type: "game-download",
		points: 1,
		fallback: true,
		why: "the README's opening calls it a game, in a language that runs on a computer, with no web page",
		test: {
			all: [
				{ readmeIntro: ["game", "games"] },
				{ language: computerLanguages },
				{ noPath: /(^|\/)index\.html$/ },
				// An engine, a framework or a launcher says "game" too: 8 of 15 such tools among 61 typed by this point.
				{
					not: {
						any: [
							{ topic: gameToolTopics },
							{ openingPattern: gameToolOpening },
						],
					},
				},
			],
		},
	},
	{
		type: "game-download",
		points: 2,
		why: "the README talks about a game",
		test: { readme: ["game", "games", "gameplay"] },
	},
	{
		type: "game-download",
		points: 2,
		why: "the Playable URL is an itch.io page",
		test: { host: "itch.io" },
	},

	// game-platform
	{
		type: "game-platform",
		points: 5,
		why: "the Playable URL is on Sprig",
		test: { host: "sprig.hackclub.com" },
	},
	{
		type: "game-platform",
		points: 4,
		why: "a ROM file in the repository",
		test: { path: romFiles },
	},
	{
		type: "game-platform",
		points: 4,
		why: "a ROM file attached to a release",
		test: { asset: romFiles },
	},
	{
		type: "game-platform",
		points: 3,
		why: "the README names a handheld, console or fantasy console",
		test: {
			readme: [
				"sprig",
				"game boy",
				"gameboy",
				"gba",
				"nes",
				"pico-8",
				"tic-80",
				"playdate",
			],
		},
	},
	{
		type: "game-platform",
		points: 3,
		why: "a repository topic about a retro or handheld system",
		test: {
			topic: ["sprig", "gameboy", "gba", "nes", "pico-8", "tic-80", "playdate"],
		},
	},

	// game-roblox
	{
		type: "game-roblox",
		points: 5,
		why: "the Playable URL is a Roblox game page",
		test: { service: ["roblox"] },
	},
	{
		type: "game-roblox",
		points: -4,
		why: "the README calls it a Roblox Studio plugin, which is a tool and not a game",
		test: { readme: robloxPluginPhrases },
	},
	{
		type: "game-roblox",
		points: -5,
		why: "a repository topic about Roblox Studio plugins, which are tools and not games",
		test: { topic: robloxPluginTopics },
	},
	{
		type: "game-roblox",
		points: 4,
		why: "a Roblox place or model file",
		test: { path: /\.(rbxl|rbxlx|rbxm|rbxmx)$/ },
	},
	{
		type: "game-roblox",
		points: 3,
		why: "a Rojo project file",
		test: { path: /(^|\/)default\.project\.json$/ },
	},
	{
		type: "game-roblox",
		points: 2,
		why: "Luau source files",
		test: { path: /\.luau$/ },
	},
	{
		type: "game-roblox",
		points: 3,
		why: "the README names Roblox",
		test: { readme: ["roblox", "rojo"] },
	},

	// mobile-app
	{
		type: "mobile-app",
		points: 4,
		why: "an Android manifest",
		test: { path: /(^|\/)androidmanifest\.xml$/ },
	},
	{
		type: "mobile-app",
		points: 4,
		why: "an Xcode project that is not in a macOS folder",
		// A macOS app has one too (a Flutter app's `macos/Runner.xcodeproj`).
		test: { path: /^(?!(?:.*\/)?(?:macos|osx)\/).*\.xcodeproj(\/|$)/ },
	},
	{
		type: "mobile-app",
		points: 4,
		why: "a mobile framework in the dependencies",
		test: {
			npm: [
				"react-native",
				"expo",
				"@capacitor/core",
				"@ionic/angular",
				"nativescript",
			],
		},
	},
	{
		type: "mobile-app",
		points: 3,
		why: "an Expo build configuration",
		test: { path: /^eas\.json$/ },
	},
	{
		type: "mobile-app",
		points: 3,
		why: "a Flutter project",
		test: { manifestText: { file: /pubspec\.yaml$/, contains: /\bflutter:/ } },
	},
	// A Flutter app with desktop runners has no command line of its own: a Rust or Python program beside it is its helper.
	{
		type: "cli",
		points: -5,
		why: "a Flutter desktop app: the programs beside the app are its helpers",
		test: {
			all: [
				{ manifestText: { file: /pubspec\.yaml$/, contains: /\bflutter:/ } },
				{ path: /(^|\/)(windows|macos|linux)\/runner\// },
			],
		},
	},
	// `flutter create` makes every platform's folder; an author who kept only the desktop runners made a desktop app.
	{
		type: "mobile-app",
		points: -3,
		why: "a Flutter project with desktop runner folders and no android or ios folder: it is for the desktop",
		test: {
			all: [
				{ manifestText: { file: /pubspec\.yaml$/, contains: /\bflutter:/ } },
				{ path: /(^|\/)(windows|macos|linux)\/runner\// },
				{ noPath: /(^|\/)(android|ios)\// },
			],
		},
	},
	{
		type: "mobile-app",
		points: -3,
		why: "the README presents a Mac program and names no phone platform",
		test: macProgram,
	},
	{
		type: "mobile-app",
		points: 4,
		why: "an APK, AAB or IPA attached to a release",
		test: { asset: /\.(apk|aab|ipa)$/ },
	},
	{
		type: "mobile-app",
		points: 4,
		why: "the Playable URL is a mobile store or test release",
		test: {
			service: ["play-store", "app-store", "testflight", "play-testing"],
		},
	},
	{
		type: "mobile-app",
		points: 1,
		why: "mostly Kotlin, Swift or Dart code",
		test: { language: ["Kotlin", "Swift", "Dart"] },
	},

	// desktop-app
	{
		type: "desktop-app",
		points: 4,
		why: "a desktop framework in the dependencies",
		test: {
			any: [
				{
					npm: [
						"electron",
						"electron-builder",
						"@electron-forge/cli",
						"@tauri-apps/api",
						"@tauri-apps/cli",
					],
				},
				{
					dependency: [
						"pyqt5",
						"pyqt6",
						"pyside2",
						"pyside6",
						"customtkinter",
						"wxpython",
					],
				},
			],
		},
	},
	{
		type: "desktop-app",
		points: 4,
		why: "a Tauri configuration",
		test: { path: /(^|\/)tauri\.conf\.json$|(^|\/)src-tauri\// },
	},
	{
		type: "desktop-app",
		points: 3,
		why: "a WPF or MAUI application file",
		test: { path: /(^|\/)app\.xaml$/ },
	},
	{
		type: "desktop-app",
		points: 3,
		why: "a Qt project",
		test: {
			manifestText: { file: /cmakelists\.txt$/, contains: /\bqt[3-6]?\b/i },
		},
	},
	// A qmake project (`.pro`) has no CMakeLists.txt to read, but a Qt Widgets project always has forms or resources.
	{
		type: "desktop-app",
		points: 3,
		why: "Qt Designer forms or Qt resource files",
		test: { path: /\.(ui|qrc)$/ },
	},
	{
		type: "desktop-app",
		points: 3,
		why: "an installer or app build attached to a release",
		test: { asset: installers },
	},
	// Releases are read only for a type that needs them, so a project that has no other sign never sees its own assets: its README's Download link is the only evidence (a repository that holds only the README, or a Swift or C# program whose files no signal knows).
	{
		type: "desktop-app",
		points: 3,
		why: "the README links an installer or app build of the project's own releases",
		test: { releaseLink: installerFile },
	},
	// Only for Swift code: elsewhere the phrases are a UI's menu bar or an adapter that is "native macOS".
	{
		type: "desktop-app",
		points: 3,
		why: "mostly Swift code, and the README presents itself as a Mac program and names no phone platform",
		test: { all: [{ language: ["Swift"] }, macAppDescribed] },
	},
	{
		type: "desktop-app",
		points: 2,
		why: "Flutter desktop runner folders",
		test: { path: /(^|\/)(windows|macos|linux)\/runner\// },
	},
	{
		type: "desktop-app",
		points: 2,
		why: "the README calls it a desktop app",
		test: { readme: ["desktop app", "desktop application"] },
	},
	// A desktop program with a website for a Playable URL is both: these are weak on their own (2) and reach the second-type minimum (4) only together.
	{
		type: "desktop-app",
		points: 2,
		why: "the README calls it a desktop client, program, tool, editor or player",
		test: {
			readmePattern:
				/\bdesktop (?:[\w-]+ )?(?:client|program|tool|editor|player)\b/i,
		},
	},
	{
		type: "desktop-app",
		points: 4,
		why: "a Java desktop toolkit in the build file",
		test: {
			manifestText: {
				file: /(pom\.xml|build\.gradle(\.kts)?)$/,
				contains:
					/org\.openjfx|javafx[.-](controls|fxml|base|graphics)|org\.eclipse\.swt|jpackage/,
			},
		},
	},
	{
		type: "desktop-app",
		points: 2,
		why: "the README names a Java desktop toolkit",
		test: { readme: ["java swing", "javafx", "jpackage"] },
	},
	{
		type: "desktop-app",
		points: 2,
		why: "the README names a Windows installer or the Microsoft Store",
		test: {
			readme: ["msi installer", "windows installer", "microsoft store"],
		},
	},

	// cli
	{
		type: "cli",
		points: 4,
		why: "a bin entry in package.json",
		test: { manifestText: { file: /package\.json$/, contains: /"bin"\s*:/ } },
	},
	{
		type: "cli",
		points: 4,
		why: "a console script in the Python packaging files",
		test: {
			manifestText: {
				file: /(setup\.py|setup\.cfg|pyproject\.toml)$/,
				contains:
					/console_scripts|\[project\.scripts\]|\[tool\.poetry\.scripts\]/,
			},
		},
	},
	{
		type: "cli",
		points: 4,
		why: "a [[bin]] target in Cargo.toml",
		test: { manifestText: { file: /cargo\.toml$/, contains: /\[\[bin\]\]/ } },
	},
	{
		type: "cli",
		points: 2,
		why: "a Rust main.rs",
		test: { path: /(^|\/)src\/main\.rs$/ },
	},
	{
		type: "cli",
		points: 2,
		why: "extra Rust binaries in src/bin",
		test: { path: /(^|\/)src\/bin\// },
	},
	{
		type: "cli",
		points: 3,
		why: "a Go command (cmd/<name>/main.go)",
		test: { path: /(^|\/)cmd\/[^/]+\/main\.go$/ },
	},
	{
		type: "cli",
		points: 2,
		why: "a Go main.go",
		test: { path: /^main\.go$/ },
	},
	{
		type: "cli",
		points: 2,
		why: "a cli source file",
		test: { path: /(^|\/)cli\.(js|mjs|ts|py|rs|go)$/ },
	},
	{
		type: "cli",
		points: 2,
		why: "a command-line library in the dependencies",
		test: {
			any: [
				{
					npm: [
						"commander",
						"yargs",
						"oclif",
						"@oclif/core",
						"meow",
						"cac",
						"ink",
					],
				},
				{
					dependency: [
						"click",
						"typer",
						"clap",
						"cobra",
						"urfave/cli",
						"docopt",
					],
				},
			],
		},
	},
	{
		type: "cli",
		points: 2,
		why: "the README shows a command given flags",
		test: { usageFlags: true },
	},
	{
		type: "cli",
		points: 3,
		why: "the README runs a script of the repository with a flag or an argument",
		test: { scriptCommand: true },
	},
	{
		type: "cli",
		points: 2,
		why: "a repository topic about command-line tools",
		test: { topic: ["cli", "command-line", "command-line-tool", "terminal"] },
	},
	// A Swift package declares its programs and its libraries in Package.swift, which an @main type in a file of any name would not show.
	{
		type: "cli",
		points: 4,
		why: "a Swift package that declares an executable",
		test: {
			manifestText: {
				file: /^package\.swift$/,
				contains: /\.executable(?:Target)?\(/,
			},
		},
	},
	// A tool written as shell scripts has no manifest to show it: the language and a script at the top do. An installer,
	// a setup or a build script at the top is not the program itself (a theme or a GUI with an install.sh is not a command).
	{
		type: "cli",
		points: 3,
		why: "mostly shell code, with a script of its own at the top of the repository",
		test: {
			all: [
				{ language: ["Shell"] },
				{
					path: /^(?!(?:[^/]*[-_])?(?:un)?(?:install(?:er)?|setup|bootstrap|builds?|tests?|deploy)[-_.])[^/]+\.(?:sh|bash)$/,
				},
			],
		},
	},

	// library
	// A Swift package's library product is what other projects add through Swift Package Manager.
	{
		type: "library",
		points: 3,
		why: "a Swift package that declares a library product",
		test: {
			manifestText: {
				file: /^package\.swift$/,
				contains: /\.library\(/,
			},
		},
	},
	{
		type: "library",
		points: 2,
		why: "package.json declares exports, types or a main file",
		test: {
			manifestText: {
				file: /package\.json$/,
				contains: /"(exports|types|module)"\s*:/,
			},
		},
	},
	{
		type: "library",
		points: 1,
		why: "package.json declares a main file",
		test: { manifestText: { file: /package\.json$/, contains: /"main"\s*:/ } },
	},
	{
		type: "library",
		points: 3,
		why: "jsr.json or deno.json declares the exports of a module, as a package published to JSR does",
		test: {
			manifestText: {
				file: /(^|\/)(jsr|deno)\.jsonc?$/,
				contains: /"exports"\s*:/,
			},
		},
	},
	// Only the one at the top: a private package in a `site/`, `docs/` or `example/` folder is the library's own demo or documentation, and says nothing about the project.
	{
		type: "library",
		points: -3,
		why: "the package.json at the top is marked private, as an application's is",
		test: {
			manifestText: {
				file: /^package\.json$/,
				contains: /"private"\s*:\s*true/,
			},
		},
	},
	{
		type: "library",
		points: 1,
		why: "a source index file",
		test: { path: /^(src\/)?index\.(js|mjs|ts)$/ },
	},
	{
		type: "library",
		points: 2,
		why: "a Python build system",
		test: {
			manifestText: { file: /pyproject\.toml$/, contains: /\[build-system\]/ },
		},
	},
	{
		type: "library",
		points: 2,
		why: "a Python package folder",
		test: { path: /^[^/]+\/__init__\.py$/ },
	},
	{
		type: "library",
		points: -3,
		why: "manage.py at the top: a Django project is an application, and its package folders and build file are not a library's",
		test: { path: /^manage\.py$/ },
	},
	{
		type: "library",
		points: 3,
		why: "composer.json declares a library",
		test: {
			manifestText: {
				file: /composer\.json$/,
				contains: /"type"\s*:\s*"library"/,
			},
		},
	},
	{
		type: "library",
		points: 2,
		why: "composer.json, which Composer reads as a library when it names no other type",
		test: {
			manifestText: {
				file: /composer\.json$/,
				contains: /^(?![\s\S]*"type"\s*:\s*"[^"]*")/,
			},
		},
	},
	{
		type: "library",
		points: -3,
		why: "composer.json declares a project, as an application's does",
		test: {
			manifestText: {
				file: /composer\.json$/,
				contains: /"type"\s*:\s*"project"/,
			},
		},
	},
	{
		type: "library",
		points: 3,
		why: "a Ruby gemspec",
		test: { path: /\.gemspec$/ },
	},
	{
		type: "library",
		points: 3,
		why: "a Rust lib.rs",
		test: { path: /(^|\/)src\/lib\.rs$/ },
	},
	{
		type: "library",
		points: 3,
		why: "an R package (a NAMESPACE file at the top)",
		test: { path: /^namespace$/ },
	},
	{
		type: "library",
		points: 3,
		why: "mix.exs declares a Hex package",
		test: {
			manifestText: {
				file: /(^|\/)mix\.exs$/,
				contains: /\bpackage:\s|\bdefp?\s+package\b/,
			},
		},
	},
	// `stack new` makes a library beside the executable of an application, so a library stanza counts only when no executable argues against it.
	{
		type: "library",
		points: 3,
		why: "a Haskell library stanza",
		test: {
			manifestText: { file: /\.cabal$/, contains: /^library\b/im },
		},
	},
	{
		type: "library",
		points: -3,
		why: "a Haskell executable stanza, as an application's has",
		test: {
			manifestText: { file: /\.cabal$/, contains: /^executable\s/im },
		},
	},
	{
		type: "library",
		points: 3,
		why: "an hpack library section",
		test: {
			manifestText: { file: /(^|\/)package\.yaml$/, contains: /^library:/m },
		},
	},
	{
		type: "library",
		points: -3,
		why: "an hpack executables section, as an application's has",
		test: {
			manifestText: {
				file: /(^|\/)package\.yaml$/,
				contains: /^executables?:/m,
			},
		},
	},
	{
		type: "library",
		points: 3,
		why: "build.sbt publishes the project",
		test: {
			manifestText: {
				file: /(^|\/)build\.sbt$/,
				contains: /\bpublish(To|MavenStyle|Artifact)\b|\bsonatype/i,
			},
		},
	},
	{
		type: "library",
		points: 2,
		why: "the Playable URL is a package registry page",
		test: { urlKind: "package" },
	},
	{
		type: "library",
		points: 2,
		why: "a repository topic about libraries",
		test: { topic: ["library", "sdk", "api-wrapper", "package", "framework"] },
	},
	{
		type: "library",
		points: 1,
		why: "the README tells people to install it as a package",
		test: {
			readme: [
				"pip install",
				"npm install",
				"cargo add",
				"go get",
				"composer require",
				"gem install",
				"dotnet add package",
			],
		},
	},
	{
		type: "cli",
		points: 2,
		why: "the Playable URL is a package registry page",
		test: { urlKind: "package" },
	},

	// browser-extension
	{
		type: "browser-extension",
		points: 6,
		why: "a manifest.json with a manifest_version",
		test: {
			manifestText: {
				file: /(^|\/)manifest\.json$/,
				contains: /"manifest_version"/,
			},
		},
	},
	{
		type: "browser-extension",
		points: 3,
		why: "an extension tool in the dependencies",
		test: {
			npm: [
				"webextension-polyfill",
				"@types/chrome",
				"@crxjs/vite-plugin",
				"plasmo",
				"wxt",
				"web-ext",
			],
		},
	},
	{
		type: "browser-extension",
		points: 4,
		why: "the Playable URL is an extension store page",
		test: { service: ["chrome-web-store", "firefox-addons", "edge-addons"] },
	},
	{
		type: "browser-extension",
		points: 2,
		why: "the README calls it a browser extension",
		test: {
			readme: [
				"chrome extension",
				"browser extension",
				"firefox add-on",
				"firefox addon",
				"web extension",
			],
		},
	},
	// WXT, Plasmo and CRXJS write the manifest when the extension is built, so a repository that uses
	// one has none of its own.
	{
		type: "browser-extension",
		points: -3,
		why: "no manifest.json anywhere, so the README and topics may be about extensions (a manifest library, a template) rather than be one",
		test: {
			all: [
				{ noPath: /(^|\/)manifest\.json$/ },
				{ not: { npm: manifestBuilders } },
			],
		},
	},
	{
		type: "web-app",
		points: -3,
		why: "an extension build tool in the dependencies, so the web framework is the extension's popup and not the product",
		test: { npm: manifestBuilders },
	},
	{
		type: "browser-extension",
		points: 3,
		why: "a repository topic about browser extensions",
		test: {
			topic: [
				"chrome-extension",
				"browser-extension",
				"firefox-addon",
				"webextension",
				"firefox-extension",
			],
		},
	},

	// bot
	{
		type: "bot",
		points: 5,
		why: "a Discord or Slack library in the dependencies",
		test: {
			any: [
				{ npm: ["discord.js", "@slack/bolt", "@slack/web-api"] },
				{
					dependency: [
						"discord.py",
						"py-cord",
						"nextcord",
						"disnake",
						"interactions.py",
						"hikari",
						"discordgo",
						"serenity",
						"slack_bolt",
						"slack-bolt",
						"slack_sdk",
					],
				},
			],
		},
	},
	{
		type: "bot",
		points: 5,
		why: "the Playable URL is a bot install or server invite link",
		test: { urlKind: "invite" },
	},
	{
		type: "bot",
		points: 2,
		why: "the README talks about a Discord or Slack bot",
		test: {
			readme: ["discord bot", "slack bot", "slash command", "slash commands"],
		},
	},
	{
		type: "bot",
		points: 3,
		why: "a repository topic about bots",
		test: {
			topic: [
				"discord-bot",
				"discordbot",
				"slack-bot",
				"discord",
				"slack",
				"bot",
			],
		},
	},

	// mod-plugin
	{
		type: "mod-plugin",
		points: 3,
		why: "the README calls it a Roblox Studio plugin",
		test: { readme: robloxPluginPhrases },
	},
	{
		type: "mod-plugin",
		points: 4,
		why: "a repository topic about Roblox Studio plugins",
		test: { topic: robloxPluginTopics },
	},
	{
		type: "mod-plugin",
		points: 6,
		why: "a mod loader's metadata file",
		test: {
			path: /(^|\/)(fabric\.mod\.json|quilt\.mod\.json|modrinth\.index\.json|mcmod\.info|(neoforge\.)?mods\.toml)$/,
		},
	},
	{
		type: "mod-plugin",
		points: 6,
		why: "a Minecraft server plugin file",
		test: { path: /(^|\/)(paper-)?plugin\.yml$|(^|\/)bungee\.yml$/ },
	},
	{
		type: "mod-plugin",
		points: 5,
		why: "a VS Code extension (a contributes section in package.json)",
		test: {
			manifestText: { file: /package\.json$/, contains: /"contributes"\s*:/ },
		},
	},
	{
		type: "mod-plugin",
		points: 6,
		why: "an Obsidian plugin manifest",
		test: {
			manifestText: { file: /manifest\.json$/, contains: /"minAppVersion"/ },
		},
	},
	{
		type: "mod-plugin",
		points: 3,
		why: "a data pack or resource pack",
		test: { path: /(^|\/)pack\.mcmeta$/ },
	},
	// A pack for each game version, or a data pack beside its resource pack: the repository is the packs, and a helper tool beside them (a WPF updater, a build script the README runs) is not its type. Of 1006 saved repositories 59 hold a pack.mcmeta and 14 hold two or more (2026-12-17): 12 were typed mod-plugin already, one (7 packs and a WPF updater) a desktop app and one (a build script the README runs) a command line tool.
	{
		type: "mod-plugin",
		points: 3,
		why: "two or more data packs or resource packs, outside examples and tests",
		test: {
			pathCount: {
				path: outsideSamples(/(^|\/)pack\.mcmeta$/),
				atLeast: 2,
			},
		},
	},
	// A data pack whose pack.mcmeta is not in the repository: one built with beet (a beet.json or beet.yml at the top, a src folder) or one with a data folder only. Of 1051 saved repositories (2026-12-17) 27 had a data pack's files and no pack.mcmeta: 8 had a beet config and 3 a data folder of advancements, loot tables or functions, all untyped. Guarded by the missing pack.mcmeta so that a repository with one scores as it did.
	{
		type: "mod-plugin",
		points: 3,
		why: "a data pack's files with no pack.mcmeta: a beet config or a data folder of advancements, loot tables or functions",
		test: {
			all: [
				{ noPath: /(^|\/)pack\.mcmeta$/ },
				{
					any: [
						{ path: /^beet\.(json|ya?ml)$/ },
						{
							path: outsideSamples(
								/(^|\/)data\/[a-z0-9_.-]+\/(advancements?|loot_tables?|functions?|worldgen|banner_pattern)\//,
							),
						},
					],
				},
			],
		},
	},
	{
		type: "mod-plugin",
		points: 4,
		why: "an editor or game plugin API in the dependencies",
		test: { npm: ["@types/vscode", "obsidian", "@raycast/api"] },
	},
	{
		type: "mod-plugin",
		points: 4,
		why: "the Playable URL is a mod or plugin page",
		test: {
			service: [
				"modrinth",
				"curseforge",
				"steam-workshop",
				"vscode-marketplace",
				"open-vsx",
				"hangar",
				"thunderstore",
				"spigot",
				"bukkit",
				"nexusmods",
				"jetbrains-marketplace",
			],
		},
	},
	{
		type: "mod-plugin",
		// Under the 3 points a type needs alone: a README that merely mentions "a VS Code extension"
		// (a roadmap line, an integration) is not the project's own metadata, which is worth more.
		points: 2,
		why: "the README calls it a mod or plugin",
		test: {
			readme: [
				"minecraft mod",
				"forge mod",
				"fabric mod",
				"spigot plugin",
				"paper plugin",
				"bukkit plugin",
				"vs code extension",
				"vscode extension",
				"obsidian plugin",
				"mod loader",
			],
		},
	},

	// docker-image
	{
		type: "docker-image",
		points: 1,
		why: "a Dockerfile",
		test: { path: dockerfile },
	},
	// A Dockerfile beside application code is how an app is packaged. A repository with a Dockerfile
	// and none is the image itself: a base image, a server's image, a collection of Dockerfiles.
	{
		type: "docker-image",
		points: 3,
		why: "a Dockerfile and no application code, so the image is the project",
		test: { all: [{ path: dockerfile }, { noPath: applicationCode }] },
	},
	{
		type: "docker-image",
		points: 5,
		why: "the Playable URL is a container registry page",
		test: { service: ["docker-hub", "ghcr", "quay", "gcr", "ecr-public"] },
	},
	{
		type: "docker-image",
		points: 2,
		why: "the README tells people to pull an image",
		test: { readme: ["docker pull", "docker image"] },
	},

	// low-level
	{
		type: "low-level",
		points: 4,
		why: "a linker script",
		test: { path: /\.(ld|lds)$/ },
	},
	{
		type: "low-level",
		points: 3,
		why: "a bootloader or kernel source file",
		test: { path: /(^|\/)(boot|bootloader|kernel)[^/]*\.(asm|s|c|rs)$/ },
	},
	{
		type: "low-level",
		points: 3,
		why: "a disk or ISO image",
		test: { path: /\.(iso|img)$/ },
	},
	{
		type: "low-level",
		points: 3,
		why: "a QEMU command in the build file",
		test: { manifestText: { file: /makefile$/, contains: /qemu/i } },
	},
	{
		type: "low-level",
		points: 3,
		why: "the README talks about a bootloader, bare-metal code, QEMU or CHIP-8",
		test: {
			readme: ["bootloader", "bare metal", "osdev", "qemu", "chip-8", "chip8"],
		},
	},
	{
		type: "low-level",
		// Words that ordinary READMEs use as well ("runs on any operating system", a convolution
		// kernel, a Jupyter kernel): under the 3 points a type needs alone.
		points: 2,
		why: "the README mentions a kernel or an operating system",
		test: { readme: ["kernel", "operating system"] },
	},
	{
		type: "low-level",
		points: 3,
		why: "a repository topic about operating systems or emulators",
		test: {
			topic: [
				"osdev",
				"os",
				"kernel",
				"operating-system",
				"bootloader",
				"emulator",
				"chip8",
				"riscv",
			],
		},
	},
	{
		type: "low-level",
		points: 2,
		why: "assembly source files",
		test: { language: ["Assembly"] },
	},

	// contribution
	{
		type: "contribution",
		points: 10,
		why: "the Code URL is a pull request",
		test: { pull: true },
	},

	// self-hosted
	{
		type: "self-hosted",
		points: 2,
		why: "a Docker Compose file",
		test: { path: /(^|\/)(docker-)?compose(\.[\w-]+)?\.ya?ml$/ },
	},
	{
		type: "self-hosted",
		points: 2,
		why: "an install script",
		test: { path: /(^|\/)(install|setup)\.sh$/ },
	},
	// Alone this is a mention: a client of a self-hosted server lists "self-hosted instances" among what it works with, and
	// 3 points is under the bar of a second type (secondaryMinimum). The same words in the title, the opening or a heading
	// say what the project is.
	{
		type: "self-hosted",
		points: 3,
		why: "the README mentions self-hosting",
		test: { readme: selfHostedWords },
	},
	{
		type: "self-hosted",
		points: 2,
		why: "the README's title, opening or a heading is about self-hosting",
		test: { readmeIntro: selfHostedIntroWords },
	},
	{
		type: "self-hosted",
		points: 4,
		why: "a repository topic about self-hosting",
		test: { topic: ["self-hosted", "selfhosted", "selfhost", "homelab"] },
	},
	// A Home Assistant add-on is software its users run on their own server, installed from Home Assistant's own store.
	{
		type: "self-hosted",
		points: 4,
		why: "a repository topic about Home Assistant add-ons",
		test: { topic: addOnTopics },
	},
	{
		type: "self-hosted",
		points: 3,
		why: "a repository.yaml at the top, which makes a repository of Home Assistant add-ons",
		test: { path: addOnRepositoryFile },
	},
	// The add-on's code may declare a command or a package (a Python add-on with a console script), but Home Assistant starts it and nobody installs or imports it.
	{
		type: "cli",
		points: -4,
		why: "a repository of Home Assistant add-ons: Home Assistant starts them, they are not run as commands",
		test: { path: addOnRepositoryFile },
	},
	{
		type: "library",
		points: -3,
		why: "a repository of Home Assistant add-ons: they are installed in Home Assistant, not imported",
		test: { path: addOnRepositoryFile },
	},
	{
		type: "docker-image",
		points: -4,
		why: "a Home Assistant add-on: it has a Dockerfile, but people install it from Home Assistant and do not pull an image",
		test: { any: [{ topic: addOnTopics }, { path: addOnRepositoryFile }] },
	},
	// A web framework in an add-on serves the add-on's own page inside Home Assistant (or its API): nobody hosts it as a site.
	{
		type: "web-app",
		points: -3,
		why: "a repository of Home Assistant add-ons: the web framework serves the add-on's own page inside Home Assistant, it is not a site to host",
		test: { path: addOnRepositoryFile },
	},
	// One add-on with no repository.yaml (a folder with its config.yaml, Dockerfile and documentation) is the same software, and a topic is not how every add-on says so.
	{
		type: "self-hosted",
		points: 3,
		why: "a folder with a Home Assistant add-on's files: config.yaml, a Dockerfile and its documentation",
		test: singleAddOn,
	},
	{
		type: "cli",
		points: -4,
		why: "a Home Assistant add-on: Home Assistant starts it, it is not run as a command",
		test: singleAddOn,
	},
	{
		type: "library",
		points: -3,
		why: "a Home Assistant add-on: it is installed in Home Assistant, not imported",
		test: singleAddOn,
	},
	{
		type: "docker-image",
		points: -4,
		why: "the files of a Home Assistant add-on: it has a Dockerfile, but people install it from Home Assistant and do not pull an image",
		test: singleAddOn,
	},
	{
		type: "web-app",
		points: -3,
		why: "a Home Assistant add-on: the web framework serves the add-on's own page inside Home Assistant, it is not a site to host",
		test: singleAddOn,
	},
	// An integration or a card for HACS is installed into its users' own Home Assistant, the same kind of software as an add-on.
	{
		type: "self-hosted",
		points: 4,
		why: "a hacs.json at the top, which makes a repository for HACS (Home Assistant's community store)",
		test: { path: hacsFile },
	},
	{
		type: "self-hosted",
		points: 4,
		why: "a Home Assistant integration (custom_components/<name>/manifest.json)",
		test: { path: integrationManifest },
	},
	// HACS installs it into Home Assistant: a helper package or console script in the folder is not what people install or run.
	{
		type: "cli",
		points: -6,
		why: "a repository for HACS: Home Assistant loads it, it is not run as a command",
		test: { path: hacsFile },
	},
	{
		type: "library",
		points: -3,
		why: "a repository for HACS: it is installed in Home Assistant, not imported",
		test: { path: hacsFile },
	},

	// hardware
	{
		type: "hardware",
		points: 5,
		why: "PCB project files",
		test: { path: outsideSamples(pcbFiles) },
	},
	{
		type: "hardware",
		points: 4,
		why: "Gerber files",
		test: {
			path: outsideSamples(
				/\.(gbr|gtl|gbl|gts|gbs|gko)$|(^|\/)gerbers?[^/]*\.zip$/,
			),
		},
	},
	{
		type: "hardware",
		points: 4,
		why: "a bill of materials",
		test: {
			path: outsideSamples(
				/(^|\/)(bom|bill[-_ ]?of[-_ ]?materials)[^/]*\.(csv|md|txt|xlsx|json)$/,
			),
		},
	},
	{
		type: "hardware",
		points: 4,
		why: "microcontroller firmware (an Arduino sketch or PlatformIO project)",
		test: { path: outsideSamples(/\.ino$|(^|\/)platformio\.ini$/) },
	},
	{
		type: "hardware",
		points: 4,
		why: "keyboard firmware files (QMK, ZMK or KMK)",
		test: { path: keyboardFirmware },
	},
	{
		type: "hardware",
		points: 3,
		why: "3D model files",
		test: {
			path: outsideSamples(/\.(stl|3mf|step|stp|f3d|fcstd|scad)$/),
		},
	},
	{
		type: "hardware",
		points: 3,
		why: "the README's opening names electronics",
		// Only its title, tagline, opening paragraph and headings: one word further down (a profile README's list of skills, an
		// MCP server that "also works with Arduino boards") typed 10 of 19 saved projects hardware that were not about electronics.
		test: {
			readmeIntro: [
				"pcb",
				"kicad",
				"bill of materials",
				"microcontroller",
				"arduino",
				"esp32",
				"rp2040",
				"raspberry pi pico",
				"stm32",
				"3d print",
				"3d printed",
				"3d-printed",
				"soldering",
				"breadboard",
			],
		},
	},
	{
		type: "hardware",
		points: 3,
		why: "a repository topic about hardware",
		test: {
			topic: [
				"hardware",
				"pcb",
				"kicad",
				"arduino",
				"esp32",
				"rp2040",
				"3d-printing",
				"electronics",
				"platformio",
				"raspberry-pi-pico",
			],
		},
	},
	{
		type: "hardware",
		points: -3,
		why: "an agent skill (a SKILL.md file): a tool for AI agents that works on hardware designs, not a design",
		test: { path: shippedSkill },
	},

	// an Arduino library: the Library Manager's manifest at the top
	{
		type: "library",
		points: 6,
		why: "an Arduino library (a library.properties file at the top)",
		test: { path: arduinoLibraryManifest },
	},
	{
		type: "hardware",
		points: -7,
		why: "an Arduino library with no board files: software for a board, not a board",
		test: {
			all: [
				{ path: arduinoLibraryManifest },
				{ noPath: outsideSamples(pcbFiles) },
			],
		},
	},
];
