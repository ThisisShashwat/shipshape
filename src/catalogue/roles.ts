/**
 * The part a file plays in a project, found from its path alone. The hardware rules of
 * docs/ship-requirements.md (section 11, "Recognised file types by role") and the type signals
 * read these; the lists grow when a format turns up that is missing.
 */
export const fileRoles = [
	"bom",
	"pcb-kicad-project",
	"pcb-kicad-schematic",
	"pcb-kicad-board",
	/**
	 * KiCad 5's project file. `.pro` is also a Qt project, so it is not one of the `pcb-project`
	 * roles: only next to a `.kicad_pcb` does it mean a KiCad project.
	 */
	"pcb-kicad-legacy-project",
	"pcb-eagle-schematic",
	"pcb-eagle-board",
	"pcb-altium-schematic",
	"pcb-altium-board",
	"pcb-easyeda",
	/** EasyEDA Pro 3 keeps a project as a folder: a small project file, one file a schematic sheet, and the board. */
	"pcb-easyeda-project",
	"pcb-easyeda-schematic",
	"pcb-easyeda-board",
	/** EasyEDA's export of one document (`PCB_<name>_<date>.json`, `SCH_<name>_<date>.json`): the source of a board or of a schematic. */
	"pcb-easyeda-schematic-export",
	"pcb-easyeda-board-export",
	/** Any editable PCB project file: the union of the `pcb-` roles above, but for `pcb-kicad-legacy-project`. */
	"pcb-project",
	/** Gerber and drill files: what a fabricator needs, not the editable project. */
	"pcb-output",
	"wiring",
	/** CAD files and other formats a model can be edited in. */
	"model-source",
	/** STL, 3MF and OBJ: a shape that cannot be edited by itself. */
	"mesh",
	"firmware",
	/** `main.py`: firmware on a MicroPython board, but also any Python program. */
	"main-script",
	/** UF2, HEX, BIN and ELF files: built firmware, not its source. */
	"firmware-compiled",
	/** A data pack's or resource pack's `pack.mcmeta`: the pack is JSON and function files, which no list of languages names. */
	"minecraft-pack",
	"lockfile",
	"dockerfile",
	"compose",
	"env-example",
	/** A committed `.env`: it may hold secrets. */
	"env-file",
	"license",
	"notice",
] as const;

export type FileRole = (typeof fileRoles)[number];

/** Roles of files that support a project but are not the project itself: a license, a lockfile, an env example. */
export const supportRoles: readonly FileRole[] = [
	"lockfile",
	"env-example",
	"env-file",
	"license",
	"notice",
];

/**
 * A license file, on a lower-case path: LICENSE, LICENCE, COPYING or UNLICENSE at the top, with a
 * text extension (`.md`, `.txt`), a name for the license (`LICENSE-MIT`, `LICENSE-2.0.txt`,
 * `COPYING.LESSER`) or both; or a text file in a top-level `LICENSES` folder (the REUSE layout).
 * Never a file that only has license in its name and is code or data (`license.ts`,
 * `license-utils.js`, `licenses.json`) and never one in a deeper folder, so the one definition is
 * what GitHub itself calls the repository's license file.
 */
export const licensePath =
	/^(license|licence|copying|unlicense)([-_][a-z0-9+_-]+(\.\d+)*)?(\.(md|markdown|txt|rst|adoc|mit|apache|bsd|gpl|lgpl|agpl|mpl|isc|lesser))?$|^licenses\/[\w.+-]+\.(txt|md|markdown)$/;

/** A NOTICE file at the top, with or without a text extension (never `notice.tsx`). */
export const noticePath = /^notice(\.(md|markdown|txt|rst|adoc))?$/;

/** Files at the top of a repository that every repository has and that are not the project: README, license, ignore lists, `.github`. */
export const boilerplatePaths: readonly RegExp[] = [
	/^readme(\.[a-z]+)?$/,
	licensePath,
	noticePath,
	/^\.gitignore$/,
	/^\.gitattributes$/,
	/^\.github\//,
];

/** A role and the lower-case path that has it. Several roles can match one path. */
export type RolePattern = { role: FileRole; pattern: RegExp };

export const rolePatterns: readonly RolePattern[] = [
	{
		role: "bom",
		pattern:
			/(^|\/)(bom|bill[-_ ]?of[-_ ]?materials|parts)[^/]*\.(csv|md|txt|xlsx|json)$|(^|\/)[^/]*[-_ .](bom|bill[-_ ]?of[-_ ]?materials)([-_ .][^/]*)?\.(csv|md|txt|xlsx|json)$|(^|\/)(bom|bill[-_ ]?of[-_ ]?materials)\/[^/]+\.(csv|md|txt|xlsx|json)$/,
	},
	{ role: "pcb-kicad-project", pattern: /\.kicad_pro$/ },
	{ role: "pcb-kicad-schematic", pattern: /\.kicad_sch$/ },
	{ role: "pcb-kicad-board", pattern: /\.kicad_pcb$/ },
	{ role: "pcb-kicad-legacy-project", pattern: /\.pro$/ },
	{ role: "pcb-eagle-schematic", pattern: /\.sch$/ },
	{ role: "pcb-eagle-board", pattern: /\.brd$/ },
	{ role: "pcb-altium-schematic", pattern: /\.schdoc$/ },
	{ role: "pcb-altium-board", pattern: /\.pcbdoc$/ },
	// EasyEDA Pro 2 writes `.epro2` (an export) and `.eprj2` (the project): found on real Hack Club projects.
	// A name with `easyeda` in it is no export: of 30 real EasyEDA repositories, two held such a `.json` and both were an AI tool's data file.
	{ role: "pcb-easyeda", pattern: /\.(epro|eprj)2?$/ },
	// EasyEDA Pro 3: `X.eprj3` (a manifest), `pcb/PCB1.epcb2` and `sch/<name>/<sheet>.esch2`.
	{ role: "pcb-easyeda-project", pattern: /\.eprj3$/ },
	{ role: "pcb-easyeda-schematic", pattern: /\.esch2$/ },
	{ role: "pcb-easyeda-board", pattern: /\.epcb2$/ },
	// What "Export > Document source" writes: the document's kind, its name and the day, as `.json`.
	// A name with no day (`pcb_plan.json`) is not told from any tool's own data file, so it is no role.
	{
		role: "pcb-easyeda-schematic-export",
		pattern: /(^|\/)sch_[^/]*_\d{4}-\d{2}-\d{2}[^/]*\.json$/,
	},
	{
		role: "pcb-easyeda-board-export",
		pattern: /(^|\/)pcb_[^/]*_\d{4}-\d{2}-\d{2}[^/]*\.json$/,
	},
	{
		role: "pcb-output",
		pattern:
			/\.(gbr|gtl|gbl|gts|gbs|gto|gbo|gtp|gbp|gko|gm1|gml|drl|xln)$|(^|\/)gerbers?[^/]*\.zip$|(^|\/)gerbers?\//,
	},
	{
		role: "wiring",
		pattern:
			/(wiring|schematic|circuit|diagram|fritzing)[^/]*\.(png|jpe?g|gif|webp|svg|pdf)$|\.(fzz|fzpz)$/,
	},
	{
		role: "model-source",
		pattern:
			/\.(step|stp|f3d|f3z|fcstd|scad|blend|iges|igs|ipt|sldprt|3dm|skp)$/,
	},
	{ role: "mesh", pattern: /\.(stl|3mf|obj)$/ },
	{
		role: "firmware",
		pattern:
			/\.(ino|keymap)$|(^|\/)(platformio\.ini|code\.py|boot\.py|keymap\.c|rules\.mk|west\.yml)$|(^|\/)kmk\//,
	},
	{ role: "main-script", pattern: /(^|\/)main\.py$/ },
	{ role: "firmware-compiled", pattern: /\.(uf2|hex|bin|elf)$/ },
	{ role: "minecraft-pack", pattern: /(^|\/)pack\.mcmeta$/ },
	{
		role: "lockfile",
		pattern:
			/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|poetry\.lock|uv\.lock|pipfile\.lock|cargo\.lock|go\.sum|gemfile\.lock|composer\.lock|pubspec\.lock)$/,
	},
	{
		role: "dockerfile",
		pattern: /(^|\/)dockerfile(\.[\w.-]+)?$|\.dockerfile$/,
	},
	{
		role: "compose",
		pattern: /(^|\/)(docker-)?compose(\.[\w-]+)?\.ya?ml$/,
	},
	{
		role: "env-example",
		// `.env.example`, `.env.local.example`, `example.env` (a bot found on Codeberg ships that one), `env.sample`.
		pattern:
			/(^|\/)\.env(\.[\w-]+)*\.(example|sample|template|dist)$|(^|\/)\.?(example|sample|template)[._-]env$|(^|\/)\.?env[._-](example|sample|template)$|(^|\/)(config|settings)\.(example|sample)\.[\w.]+$/,
	},
	{ role: "env-file", pattern: /(^|\/)\.env$/ },
	{ role: "license", pattern: licensePath },
	{ role: "notice", pattern: noticePath },
];

/** The roles whose union is `pcb-project`. */
export const pcbProjectRoles: readonly FileRole[] = [
	"pcb-kicad-project",
	"pcb-kicad-schematic",
	"pcb-kicad-board",
	"pcb-eagle-schematic",
	"pcb-eagle-board",
	"pcb-altium-schematic",
	"pcb-altium-board",
	"pcb-easyeda",
	"pcb-easyeda-project",
	"pcb-easyeda-schematic",
	"pcb-easyeda-board",
	"pcb-easyeda-schematic-export",
	"pcb-easyeda-board-export",
];

/**
 * Folders of other people's code, of generated files or of test data: nothing under them says what
 * the project is. `wwwroot` is the folder an ASP.NET site serves to the browser as it is: the
 * jQuery and Bootstrap its template copies into `wwwroot/lib` and its few page scripts are not a
 * JavaScript project, so they ask for no `package.json`. Test data is the files a project's tests
 * read: a coding tool's `tests/fixtures/corpus/bom.go.txt` (a byte-order-mark case) is not a bill of
 * materials, and makes it no hardware project. `Formula` and `Casks` hold Homebrew's recipes for
 * installing a project, written in Ruby: a shell script's `Formula/tool.rb` is no Ruby project
 * and asks for no `Gemfile`.
 */
export const ignoredFolders: readonly string[] = [
	"Formula",
	"HomebrewFormula",
	"Casks",
	"fixtures",
	"__fixtures__",
	"testdata",
	"test_data",
	"test-data",
	"wwwroot",
	"node_modules",
	"vendor",
	"vendor-src",
	"vendored",
	"third_party",
	"third-party",
	"thirdparty",
	"bower_components",
	"Pods",
	".venv",
	"venv",
	"site-packages",
	"__pycache__",
	".git",
];

/** Package manifests by the language ecosystem they belong to. */
export const manifestFiles: readonly { pattern: RegExp; language: string }[] = [
	{ pattern: /(^|\/)(package|deno|jsr)\.jsonc?$/, language: "JavaScript" },
	// A Unity project lists its packages here and generates its own .csproj files, so there is none to commit.
	{ pattern: /^packages\/manifest\.json$/, language: "C#" },
	// Not a package manifest, but read for the same reason: it says whether this is an extension or a plugin.
	{ pattern: /(^|\/)manifest\.json$/, language: "JavaScript" },
	{
		pattern:
			/(^|\/)(requirements[\w.-]*\.txt|pyproject\.toml|setup\.py|setup\.cfg|pipfile)$/,
		language: "Python",
	},
	{ pattern: /(^|\/)cargo\.toml$/, language: "Rust" },
	{ pattern: /(^|\/)go\.mod$/, language: "Go" },
	{
		pattern: /(^|\/)(pom\.xml|build\.gradle(\.kts)?|settings\.gradle(\.kts)?)$/,
		language: "Java",
	},
	{ pattern: /(^|\/)gemfile$/, language: "Ruby" },
	{ pattern: /(^|\/)composer\.json$/, language: "PHP" },
	{ pattern: /\.(csproj|fsproj|vbproj|sln)$/, language: "C#" },
	{ pattern: /(^|\/)pubspec\.yaml$/, language: "Dart" },
	{ pattern: /(^|\/)(cmakelists\.txt|makefile)$/, language: "C and C++" },
	{ pattern: /(^|\/)package\.swift$/, language: "Swift" },
	{ pattern: /(^|\/)mix\.exs$/, language: "Elixir" },
	{ pattern: /\.cabal$|(^|\/)package\.yaml$/, language: "Haskell" },
	{ pattern: /(^|\/)build\.sbt$/, language: "Scala" },
	{
		pattern: /(^|\/)(deps\.edn|project\.clj|shadow-cljs\.edn)$/,
		language: "Clojure",
	},
];

/** Source file extensions and the language they are written in. */
export const sourceLanguages: Readonly<Record<string, string>> = {
	js: "JavaScript",
	mjs: "JavaScript",
	cjs: "JavaScript",
	jsx: "JavaScript",
	ts: "TypeScript",
	tsx: "TypeScript",
	py: "Python",
	rs: "Rust",
	go: "Go",
	java: "Java",
	kt: "Kotlin",
	swift: "Swift",
	c: "C",
	h: "C",
	cpp: "C++",
	cc: "C++",
	hpp: "C++",
	cs: "C#",
	rb: "Ruby",
	php: "PHP",
	ex: "Elixir",
	exs: "Elixir",
	heex: "Elixir",
	eex: "Elixir",
	leex: "Elixir",
	lua: "Lua",
	luau: "Luau",
	gd: "GDScript",
	dart: "Dart",
	html: "HTML",
	css: "CSS",
	scss: "CSS",
	asm: "Assembly",
	s: "Assembly",
	ino: "Arduino",
	sh: "Shell",
	bash: "Shell",
	zsh: "Shell",
	// The scripts of a Windows tool, and C++ headers and sources by their less usual extensions: of 1,604 saved repositories, 6 held only files like these and were told "none look like source code".
	ps1: "PowerShell",
	psm1: "PowerShell",
	bat: "Batch",
	cmd: "Batch",
	hh: "C++",
	hxx: "C++",
	cxx: "C++",
	// Languages with no dependency convention of their own here: counted so that a project's few
	// helper files in another language (a C or Python script) are seen as a small share of it.
	hs: "Haskell",
	lhs: "Haskell",
	scala: "Scala",
	clj: "Clojure",
	cljs: "Clojure",
	cljc: "Clojure",
	ml: "OCaml",
	mli: "OCaml",
	nim: "Nim",
	zig: "Zig",
	jl: "Julia",
	r: "R",
	elm: "Elm",
	cr: "Crystal",
	gleam: "Gleam",
	pl: "Perl",
	pm: "Perl",
	rkt: "Racket",
	erl: "Erlang",
	// What a Minecraft data pack is written in: without it a pack's functions are "no source files".
	mcfunction: "mcfunction",
	// What a Ren'Py visual novel is written in (the engine Hack Club's Storyboard recommends): without it 7 of 13 saved Ren'Py repositories were "no source files".
	rpy: "Ren'Py",
};

/**
 * Scripts a build tool writes into every project that uses it, so they say nothing of the project:
 * the Windows wrappers of Gradle and Maven (in 37 of 1,604 saved repositories, and not code a maker wrote).
 */
export const generatedScripts: readonly string[] = ["gradlew.bat", "mvnw.cmd"];

export const assetKinds = [
	"installer",
	"executable",
	"archive",
	"mobile-package",
	"disk-image",
	"rom",
	"firmware",
	"other",
] as const;

export type AssetKind = (typeof assetKinds)[number];

export const assetPlatforms = [
	"windows",
	"macos",
	"linux",
	"android",
	"ios",
] as const;

export type AssetPlatform = (typeof assetPlatforms)[number];

/** A release file by its extension: what it is, and the platform when the extension says so. */
export const assetExtensions: Readonly<
	Record<string, { kind: AssetKind; platform?: AssetPlatform }>
> = {
	exe: { kind: "executable", platform: "windows" },
	msi: { kind: "installer", platform: "windows" },
	msix: { kind: "installer", platform: "windows" },
	dmg: { kind: "installer", platform: "macos" },
	pkg: { kind: "installer", platform: "macos" },
	app: { kind: "executable", platform: "macos" },
	appimage: { kind: "executable", platform: "linux" },
	deb: { kind: "installer", platform: "linux" },
	rpm: { kind: "installer", platform: "linux" },
	snap: { kind: "installer", platform: "linux" },
	flatpak: { kind: "installer", platform: "linux" },
	apk: { kind: "mobile-package", platform: "android" },
	aab: { kind: "mobile-package", platform: "android" },
	ipa: { kind: "mobile-package", platform: "ios" },
	iso: { kind: "disk-image" },
	img: { kind: "disk-image" },
	gb: { kind: "rom" },
	gbc: { kind: "rom" },
	gba: { kind: "rom" },
	nes: { kind: "rom" },
	sfc: { kind: "rom" },
	smc: { kind: "rom" },
	nds: { kind: "rom" },
	rom: { kind: "rom" },
	uf2: { kind: "firmware" },
	hex: { kind: "firmware" },
	zip: { kind: "archive" },
	"7z": { kind: "archive" },
	tgz: { kind: "archive" },
	gz: { kind: "archive" },
	xz: { kind: "archive" },
	rar: { kind: "archive" },
};

/** Words in an archive's name that say which platform it is for. */
export const assetPlatformWords: Readonly<
	Record<AssetPlatform, readonly string[]>
> = {
	windows: ["win", "win32", "win64", "windows", "msvc"],
	macos: ["mac", "macos", "osx", "darwin"],
	linux: ["linux", "ubuntu", "debian", "gnu", "musl"],
	android: ["android"],
	ios: ["ios", "iphone"],
};
