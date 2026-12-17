import { describe, expect, it } from "vitest";
import type { FileTexts, RepoFacts, TreeFacts } from "../model/github.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { ReadmeSummary } from "../model/readme.ts";
import { classifyUrl } from "./classify.ts";
import { summariseReadme } from "./readme.ts";
import { type DetectInput, detectType } from "./type.ts";

type Project = {
	paths?: string[];
	/** Manifest texts by path. */
	files?: Record<string, string>;
	readme?: string;
	topics?: string[];
	playable?: string;
	languages?: Record<string, number>;
	assets?: string[];
	pull?: number;
};

function repoWith(topics: string[]): RepoFacts {
	return {
		fullName: "o/r",
		owner: "o",
		name: "r",
		private: false,
		archived: false,
		disabled: false,
		isTemplate: false,
		defaultBranch: "main",
		sizeKb: 10,
		topics,
		hasPages: false,
		createdAt: "2026-01-01T00:00:00Z",
		pushedAt: "2026-02-01T00:00:00Z",
		stars: 0,
		htmlUrl: "https://github.com/o/r",
	};
}

/** Build the input detection reads from a short description of a project. */
function inputOf(project: Project): DetectInput {
	const tree: TreeFacts = {
		entries: (project.paths ?? []).map((path) => ({ path, type: "blob" })),
		truncated: false,
		empty: false,
	};
	const files: FileTexts = Object.fromEntries(
		Object.entries(project.files ?? {}).map(([path, text]) => [
			path,
			{ ok: true, text, truncated: false } as const,
		]),
	);
	const readme: ReadmeSummary | undefined =
		project.readme === undefined ? undefined : summariseReadme(project.readme);
	return {
		playable: classifyUrl(project.playable ?? ""),
		tree,
		files,
		repo: repoWith(project.topics ?? []),
		...(project.languages ? { languages: project.languages } : {}),
		...(project.readme === undefined ? {} : { readmeText: project.readme }),
		...(readme ? { readme } : {}),
		...(project.assets
			? {
					releases: {
						releases: [
							{
								tag: "v1",
								draft: false,
								prerelease: false,
								assets: project.assets.map((name) => ({
									name,
									size: 1,
									contentType: "application/octet-stream",
									downloads: 0,
								})),
							},
						],
						truncated: false,
					},
				}
			: {}),
		...(project.pull === undefined ? {} : { pull: project.pull }),
	};
}

const packageJson = (extra: Record<string, unknown>) =>
	JSON.stringify({ name: "x", version: "1.0.0", ...extra });

const cases: [string, Project, ProjectType[]][] = [
	[
		"a plain site on GitHub Pages",
		{
			paths: ["index.html", "style.css", "script.js"],
			playable: "https://me.github.io/site/",
		},
		["web-app"],
	],
	[
		"a React and Vite app",
		{
			paths: ["package.json", "src/main.jsx", "index.html"],
			files: {
				"package.json": packageJson({
					dependencies: { react: "^18" },
					devDependencies: { vite: "^5" },
				}),
			},
			playable: "https://app.vercel.app/",
		},
		["web-app"],
	],
	[
		"a Flask app",
		{
			paths: ["app.py", "requirements.txt", "templates/index.html"],
			files: { "requirements.txt": "Flask==3.0.0\ngunicorn\n" },
			playable: "https://my-app.fly.dev/",
		},
		["web-app"],
	],
	[
		"a Flask app that lists only an extension package, with a browser extension in a folder",
		{
			paths: [
				"REQUIREMENTS.txt",
				"src/__main__.py",
				"src/templates/app.html",
				"webextension/manifest.json",
			],
			files: {
				"REQUIREMENTS.txt": "dotenv\nflask_dance\n",
				"webextension/manifest.json": '{"manifest_version": 3}',
			},
			readme:
				"# Tasks\n\nGet the browser extension from the webextension folder.\n",
			playable: "https://tasks.example.com/",
		},
		["browser-extension", "web-app"],
	],
	[
		"an HTML5 game with Phaser",
		{
			paths: ["index.html", "game.js", "package.json"],
			files: {
				"package.json": packageJson({ dependencies: { phaser: "^3" } }),
			},
			readme: "# Space Run\n\nA small arcade game you play in the browser.\n",
			playable: "https://me.github.io/space-run/",
		},
		["game-web"],
	],
	[
		"a game on itch.io with a games topic",
		{
			paths: ["index.html", "main.js"],
			topics: ["game", "javascript"],
			playable: "https://someone.itch.io/my-game",
		},
		["game-web"],
	],
	[
		"a web game with a general games topic and nothing else about the browser but its index.html",
		{
			paths: ["index.html", "main.js"],
			topics: ["gamedev"],
			readme: "# Coin Run\n\nA game about a coin.\n",
		},
		["game-web"],
	],
	[
		"a game made for the browser says so in a topic",
		{
			paths: ["README.md"],
			topics: ["web-game"],
			readme: "# Coin Run\n\nA game about a coin.\n",
		},
		["game-web"],
	],
	[
		"a README and a games topic with no file that says where the game is played are not a web game",
		{
			paths: ["README.md", "activity.log"],
			topics: ["gamedev", "indie-game", "unity"],
			readme:
				"# Lost Isle\n\nA public development journal for Lost Isle, a game in pre-alpha.\n",
		},
		[],
	],
	[
		"a C++ game with a games topic is not a web game",
		{
			paths: ["src/main.cpp", "CMakeLists.txt"],
			topics: ["game", "gamedev"],
			readme: "# Coin Run\n\nA game about a coin.\n",
		},
		[],
	],
	[
		"a Roblox game with general games topics is a Roblox game, not a web game",
		{
			paths: ["README.md", "src/Main.server.luau"],
			topics: ["game", "game-development", "gamedev", "roblox", "luau"],
			readme: "# Coin Bounce\n\nA Roblox game about collecting coins.\n",
		},
		["game-roblox"],
	],
	[
		"a Python game made with pygame and run from its source",
		{
			paths: ["main.py", "requirements.txt", "assets/ship.png"],
			files: { "requirements.txt": "pygame==2.6.0\n" },
			readme: "# Space Dodge\n\nA small game about dodging asteroids.\n",
		},
		["game-download"],
	],
	[
		"a Rust game made with macroquad",
		{
			paths: ["Cargo.toml", "src/main.rs"],
			files: {
				"Cargo.toml":
					'[package]\nname = "brick"\n\n[dependencies]\nmacroquad = "0.4"\n',
			},
			readme: "# Brick\n\nA brick breaker game.\n",
		},
		["game-download"],
	],
	[
		"a C# game made with MonoGame, its project in a folder",
		{
			paths: ["Air.sln", "Air/Program.cs", "Air/Air.csproj"],
			files: {
				"Air/Air.csproj":
					'<Project><ItemGroup><PackageReference Include="MonoGame.Framework.DesktopGL" Version="3.8.*" /></ItemGroup></Project>',
			},
			readme: "# Air\n\nAn air hockey game.\n",
		},
		["game-download"],
	],
	[
		"a LÖVE game, known by its conf.lua and main.lua",
		{
			paths: ["conf.lua", "main.lua", "assets/snake.png"],
			readme: "# Snake\n\nA snake game.\n",
		},
		["game-download"],
	],
	[
		"a Ren'Py visual novel, known by the options.rpy and gui.rpy of its game folder",
		{
			paths: [
				"game/options.rpy",
				"game/gui.rpy",
				"game/script.rpy",
				"game/images/bg room.png",
			],
			readme: "# Dark Fantasy\n\nA short visual novel.\n",
		},
		["game-download"],
	],
	[
		"a tool for Ren'Py, with .rpy files and no launcher files, is not a game",
		{
			paths: ["game/choice_tracker.rpy", "README.md"],
			readme:
				"# Choice Tracker\n\nA tool for Ren'Py that shows the choices made.\n",
		},
		[],
	],
	[
		"an options.rpy without a gui.rpy beside it is not enough",
		{
			paths: ["game/options.rpy", "README.md"],
			readme: "# Options\n\nA settings screen for Ren'Py.\n",
		},
		[],
	],
	[
		"a main.lua with no conf.lua is no LÖVE game",
		{ paths: ["main.lua"], readme: "# Notes\n\nA text tool.\n" },
		[],
	],
	[
		"a library for a game framework, with no program to start, stays a library",
		{
			paths: ["Cargo.toml", "src/lib.rs"],
			files: {
				"Cargo.toml":
					'[package]\nname = "input"\n\n[dependencies]\nbevy = "0.14"\n',
			},
			readme: "# Input\n\nInput handling for a Bevy game.\n",
		},
		["library"],
	],
	[
		"a command line tool that uses a game library is a tool, not also a game",
		{
			paths: ["Cargo.toml", "src/main.rs"],
			files: {
				"Cargo.toml":
					'[package]\nname = "preview"\n\n[[bin]]\nname = "preview"\n\n[dependencies]\nraylib = "5"\n',
			},
			readme: "# Preview\n\nShows a preview of a game level.\n",
		},
		["cli"],
	],
	[
		"a Python project that draws with pygame and is not about a game is not typed by it",
		{
			paths: ["main.py", "pyproject.toml"],
			files: { "pyproject.toml": 'dependencies = ["pygame", "torch"]\n' },
			readme: "# Traffic\n\nAn agent that learns to time traffic lights.\n",
		},
		[],
	],
	[
		"a Godot game with a build attached",
		{
			paths: ["project.godot", "scenes/main.tscn"],
			assets: ["mygame-windows.zip", "mygame-linux.zip"],
			readme: "# Mygame\n\nA game about a frog.\n",
			playable: "https://github.com/o/r/releases/tag/v1",
		},
		["game-download"],
	],
	[
		"a Godot game with a games topic, linked by its releases page, is not also a web game",
		{
			paths: ["project.godot", "scenes/main.tscn"],
			topics: ["game", "godot"],
			readme: "# Mygame\n\nA game about a frog.\n",
			playable: "https://github.com/o/r/releases",
		},
		["game-download"],
	],
	[
		"a Unity game with a games topic and a Drive folder is not also a web game",
		{
			paths: ["ProjectSettings/ProjectVersion.txt", "Assets/Scenes/Main.unity"],
			topics: ["game", "unity"],
			readme: "# Cube Game\n\nA game with cubes.\n",
			playable: "https://drive.google.com/drive/folders/abc",
		},
		["game-download"],
	],
	[
		"a Godot game with a web export and a games topic is both",
		{
			paths: ["project.godot", "export/web/index.wasm", "export/web/index.pck"],
			topics: ["game", "godot"],
			readme: "# Mygame\n\nA game about a frog.\n",
			playable: "https://me.itch.io/mygame",
		},
		["game-download", "game-web"],
	],
	[
		"a Unity game",
		{
			paths: ["ProjectSettings/ProjectVersion.txt", "Assets/Scenes/Main.unity"],
			readme: "# Cube Game\n\nA game with cubes.\n",
		},
		["game-download"],
	],
	[
		"an Unreal game",
		{
			paths: ["MyGame.uproject", "Source/MyGame/MyGame.cpp"],
			readme: "A game.",
		},
		["game-download"],
	],
	[
		"a Sprig game",
		{
			paths: ["game.js", "README.md"],
			readme: "# Maze\n\nA maze game for Sprig.\n",
			playable: "https://sprig.hackclub.com/gallery/maze",
		},
		["game-platform"],
	],
	[
		"a Game Boy game with a ROM",
		{
			paths: ["src/main.c", "build/game.gb"],
			readme: "# Gb Game\n\nA Game Boy game written with GBDK.\n",
		},
		["game-platform"],
	],
	[
		"a Roblox game by its link",
		{ playable: "https://www.roblox.com/games/123456789/My-Game" },
		["game-roblox"],
	],
	[
		"a Roblox Studio plugin whose link is a post on the developer forum is a plugin, not a game",
		{
			playable:
				"https://devforum.roblox.com/t/git-sync-plugin-the-missing-link/3539801",
			paths: ["plugin/main.luau"],
			readme:
				"# Git Sync\n\nA Roblox Studio plugin that keeps a place in step with a GitHub repository.\n",
		},
		["mod-plugin"],
	],
	[
		"a Roblox Studio plugin known by its topics, with a README that is only a license note and a model file, is a plugin, not a game",
		{
			playable:
				"https://devforum.roblox.com/t/git-sync-plugin-the-missing-link/3539801/9",
			paths: [
				"README.md",
				"Workspace/1.13.1/Plugin.lua",
				"Workspace/1.13.1/GitsyncUI.rbxm",
			],
			readme:
				"Basically, what the license means is that you can't publish a closed-source version of this. See the Roblox Intellectual Property Rules.\n",
			topics: ["plugin", "roblox", "roblox-studio", "roblox-studio-plugin"],
		},
		["mod-plugin"],
	],
	[
		"a Roblox game whose repository has Roblox topics but no plugin topic is still a game",
		{
			paths: ["place.rbxl"],
			readme: "# My Game\n\nA Roblox game.\n",
			topics: ["roblox", "roblox-studio"],
		},
		["game-roblox"],
	],
	[
		"a Roblox game whose README asks for the Rojo Studio plugin is still a game",
		{
			playable: "https://www.roblox.com/games/123456789/My-Game",
			paths: ["default.project.json"],
			readme:
				"# My Game\n\nA Roblox game. Install the Rojo Studio plugin to sync the code.\n",
		},
		["game-roblox"],
	],
	[
		"a forum post alone does not make a Roblox game",
		{ playable: "https://devforum.roblox.com/t/some-post/123" },
		[],
	],
	[
		"a Roblox game with Rojo",
		{
			paths: [
				"default.project.json",
				"src/server/main.server.luau",
				"place.rbxl",
			],
		},
		["game-roblox"],
	],
	[
		"an Android app",
		{
			paths: [
				"app/src/main/AndroidManifest.xml",
				"build.gradle",
				"app/build.gradle",
			],
			languages: { Kotlin: 9000, Java: 500 },
		},
		["mobile-app"],
	],
	[
		"an Expo app",
		{
			paths: ["package.json", "App.tsx", "eas.json"],
			files: {
				"package.json": packageJson({
					dependencies: { expo: "~50", react: "18", "react-native": "0.73" },
				}),
			},
		},
		["mobile-app"],
	],
	[
		"a Flutter app",
		{
			paths: [
				"pubspec.yaml",
				"lib/main.dart",
				"android/app/src/main/AndroidManifest.xml",
			],
			files: {
				"pubspec.yaml":
					"name: app\ndependencies:\n  flutter:\n    sdk: flutter\n",
			},
		},
		["mobile-app"],
	],
	[
		"an APK on the Play Store",
		{
			assets: ["app-release.apk"],
			playable: "https://play.google.com/store/apps/details?id=com.example.app",
		},
		["mobile-app"],
	],
	[
		"an Electron app",
		{
			paths: ["package.json", "main.js", "index.html"],
			files: {
				"package.json": packageJson({
					main: "main.js",
					devDependencies: { electron: "^30" },
				}),
			},
		},
		["desktop-app"],
	],
	[
		"a Tauri app",
		{
			paths: [
				"package.json",
				"src-tauri/tauri.conf.json",
				"src-tauri/src/main.rs",
				"src/App.tsx",
			],
			files: {
				"package.json": packageJson({
					dependencies: { react: "18", "@tauri-apps/api": "1" },
				}),
			},
		},
		["desktop-app"],
	],
	[
		"a PyQt app",
		{
			paths: ["main.py", "requirements.txt"],
			files: { "requirements.txt": "PyQt6==6.6\n" },
		},
		["desktop-app"],
	],
	[
		"a Qt Widgets app built with qmake (no CMakeLists.txt to read)",
		{
			paths: [
				"app.pro",
				"main.cpp",
				"mainwindow.cpp",
				"mainwindow.h",
				"mainwindow.ui",
				"resources.qrc",
			],
		},
		["desktop-app"],
	],
	[
		"a desktop app by its release and README",
		{
			assets: ["Notes-Setup.exe", "Notes.dmg"],
			readme: "# Notes\n\nA desktop app for taking notes.\n",
		},
		["desktop-app"],
	],
	[
		"an npm command-line tool",
		{
			paths: ["package.json", "bin/tool.js", "src/index.js"],
			files: {
				"package.json": packageJson({
					bin: { tool: "bin/tool.js" },
					private: false,
				}),
			},
		},
		["cli"],
	],
	[
		"a Python command-line tool",
		{
			paths: ["pyproject.toml", "tool/cli.py"],
			files: {
				"pyproject.toml":
					'[project]\nname = "tool"\n\n[project.scripts]\ntool = "tool.cli:main"\n',
			},
		},
		["cli"],
	],
	[
		"a Rust command-line tool",
		{
			paths: ["Cargo.toml", "src/main.rs"],
			files: {
				"Cargo.toml": '[package]\nname = "tool"\n\n[[bin]]\nname = "tool"\n',
			},
		},
		["cli"],
	],
	[
		"a Go command-line tool",
		{ paths: ["go.mod", "cmd/tool/main.go", "internal/x.go"] },
		["cli"],
	],
	[
		"a command-line tool shown in the README",
		{
			paths: ["src/index.js"],
			topics: ["cli"],
			readme: "# Tool\n\n```sh\ntool --verbose input.txt\n```\n",
		},
		["cli"],
	],
	[
		"an npm library",
		{
			paths: ["package.json", "src/index.ts", "tsup.config.ts"],
			files: {
				"package.json": packageJson({
					main: "dist/index.js",
					types: "dist/index.d.ts",
					exports: { ".": "./dist/index.js" },
				}),
			},
		},
		["library"],
	],
	[
		"a Rust library",
		{
			paths: ["Cargo.toml", "src/lib.rs"],
			files: { "Cargo.toml": '[package]\nname = "x"\n' },
		},
		["library"],
	],
	[
		"a PHP package that says it is a library",
		{
			paths: ["composer.json", "src/Plugin.php"],
			files: {
				"composer.json": '{"name":"a/b","type":"library","require":{}}',
			},
		},
		["library"],
	],
	[
		"a PHP package that names no type, which Composer reads as a library",
		{
			paths: ["composer.json", "src/Plugin.php"],
			files: { "composer.json": '{"name":"a/b","require":{}}' },
			playable: "https://packagist.org/packages/a/b",
		},
		["library"],
	],
	[
		"a PHP project (a Laravel site, known by its artisan file) is a web app and not a library",
		{
			paths: ["composer.json", "artisan", "app/Http/Kernel.php"],
			files: { "composer.json": '{"name":"a/b","type":"project"}' },
			playable: "https://packagist.org/packages/a/b",
		},
		["web-app"],
	],
	[
		"a Ruby gem",
		{ paths: ["tool.gemspec", "lib/tool.rb", "Gemfile"] },
		["library"],
	],
	[
		"an R package, known by its NAMESPACE file",
		{ paths: ["DESCRIPTION", "NAMESPACE", "R/lists.R", "man/lists.Rd"] },
		["library"],
	],
	[
		"a Python library",
		{
			paths: ["pyproject.toml", "mylib/__init__.py", "mylib/core.py"],
			files: { "pyproject.toml": '[build-system]\nrequires = ["hatchling"]\n' },
		},
		["library"],
	],
	[
		"a Django project is not taken for a library by its package folders and build file",
		{
			paths: [
				"manage.py",
				"pyproject.toml",
				"mysite/__init__.py",
				"mysite/settings.py",
				"mysite/wsgi.py",
				"shop/__init__.py",
				"shop/views.py",
				"shop/templates/shop/index.html",
			],
			files: {
				"pyproject.toml": '[build-system]\nrequires = ["setuptools"]\n',
			},
		},
		[],
	],
	[
		"a library with a command line",
		{
			paths: ["pyproject.toml", "mylib/__init__.py"],
			files: {
				"pyproject.toml":
					'[build-system]\nrequires = ["hatchling"]\n[project.scripts]\nmylib = "mylib:main"\n',
			},
		},
		["cli", "library"],
	],
	[
		"a Chrome extension",
		{
			paths: ["manifest.json", "content.js", "popup.html"],
			files: {
				"manifest.json": JSON.stringify({
					manifest_version: 3,
					name: "x",
					content_scripts: [],
				}),
			},
		},
		["browser-extension"],
	],
	[
		"an extension built with a tool, whose manifest is generated",
		{
			paths: ["wxt.config.ts", "entrypoints/background.ts"],
			files: {
				"package.json": packageJson({ devDependencies: { wxt: "^0.19.0" } }),
			},
			readme: "# Tabs\n\nA browser extension that sorts your tabs.\n",
			topics: ["chrome-extension"],
		},
		["browser-extension"],
	],
	[
		"an extension built with WXT and React, with no topic and no word about extensions in its README",
		{
			paths: [
				"package.json",
				"wxt.config.ts",
				"entrypoints/background.ts",
				"entrypoints/popup/index.html",
			],
			files: {
				"package.json": packageJson({
					dependencies: { react: "^19" },
					devDependencies: { wxt: "^0.20.0" },
				}),
			},
			readme:
				"# Calm chat\n\nReduces CPU use by limiting animations in live chat.\n",
		},
		["browser-extension"],
	],
	[
		"an extension built with Plasmo and React",
		{
			paths: ["package.json", "popup.tsx", "background.ts"],
			files: {
				"package.json": packageJson({
					dependencies: { plasmo: "0.90.0", react: "^18" },
				}),
			},
			readme: "# Tab sorter\n\nSorts your tabs by site.\n",
		},
		["browser-extension"],
	],
	[
		"an extension built with CRXJS and Vue",
		{
			paths: ["package.json", "manifest.config.ts", "src/popup/index.html"],
			files: {
				"package.json": packageJson({
					dependencies: { vue: "^3" },
					devDependencies: { "@crxjs/vite-plugin": "^2.0.0", vite: "^6" },
				}),
			},
			readme: "# Clipper\n\nSaves a page as Markdown.\n",
		},
		["browser-extension"],
	],
	[
		"a library of schemas for extension manifests is a library, not an extension or a plugin",
		{
			paths: [
				"package.json",
				"module.js",
				"manifest/manifest.schema.v3.json",
				"spec/fixtures/csp_valid.json",
			],
			files: {
				"package.json": packageJson({
					main: "module.js",
					devDependencies: { jasmine: "^6.0.0" },
				}),
			},
			readme:
				"# Manifest schemas\n\nJSON schemas for Chrome extension manifest files. Use them in a VS Code extension or in a script.\n",
			topics: ["chrome-extension", "json-schema"],
			playable: "https://www.npmjs.com/package/manifest-schemas",
		},
		["library"],
	],
	[
		"an extension by its store page",
		{
			paths: ["src/background.js"],
			playable:
				"https://chromewebstore.google.com/detail/my-ext/abcdefghijklmnopabcdefghijklmnop",
			readme: "A Chrome extension that darkens pages.",
		},
		["browser-extension"],
	],
	[
		"a discord.js bot",
		{
			paths: ["index.js", "package.json", "commands/ping.js"],
			files: {
				"package.json": packageJson({ dependencies: { "discord.js": "^14" } }),
			},
		},
		["bot"],
	],
	[
		"a discord.py bot",
		{
			paths: ["bot.py", "requirements.txt"],
			files: { "requirements.txt": "discord.py>=2.3\n" },
		},
		["bot"],
	],
	[
		"a bot by its invite link",
		{
			paths: ["main.py"],
			playable:
				"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot&permissions=8",
		},
		["bot"],
	],
	[
		"a bot that is also a web app",
		{
			paths: ["index.js", "package.json", "public/index.html"],
			files: {
				"package.json": packageJson({
					dependencies: { "discord.js": "^14", express: "^4" },
				}),
			},
			playable: "https://my-bot.example.com/",
		},
		["web-app", "bot"],
	],
	[
		"a cross-platform app with a browser build, known by its topics and its hosted link, is a mobile app and a web app",
		{
			paths: [
				"src/App/Platforms/Android/AndroidManifest.xml",
				"src/App/App.csproj",
			],
			topics: ["android", "ios", "linux", "mac", "wasm", "csharp"],
			playable: "https://elapsed.example.org",
		},
		["web-app", "mobile-app"],
	],
	[
		"a Rust crate with the topic wasm and no hosted link is a library, not made a web app by the topic alone",
		{ paths: ["src/lib.rs", "Cargo.toml"], topics: ["wasm", "rust"] },
		["library"],
	],
	[
		"a Fabric mod",
		{ paths: ["src/main/resources/fabric.mod.json", "build.gradle"] },
		["mod-plugin"],
	],
	[
		"a VS Code extension",
		{
			paths: ["package.json", "src/extension.ts"],
			files: {
				"package.json": packageJson({
					engines: { vscode: "^1.80.0" },
					contributes: { commands: [] },
					devDependencies: { "@types/vscode": "^1.80.0" },
				}),
			},
		},
		["mod-plugin"],
	],
	[
		"a Minecraft server plugin",
		{ paths: ["src/main/resources/plugin.yml", "pom.xml"] },
		["mod-plugin"],
	],
	[
		"a mod by its Modrinth page",
		{
			paths: ["build.gradle"],
			playable: "https://modrinth.com/mod/my-mod",
			readme: "A Fabric mod that adds ducks.",
		},
		["mod-plugin"],
	],
	[
		"a Docker image",
		{
			paths: ["Dockerfile", "entrypoint.sh"],
			playable: "https://hub.docker.com/r/me/tool",
		},
		["docker-image"],
	],
	[
		"a base image that is one Dockerfile and a README, with no link to a registry",
		{
			paths: ["Dockerfile", "README.md", "LICENSE"],
			readme:
				"# Armhf builder\n\nA Debian image for building a program on armhf.\n",
		},
		["docker-image"],
	],
	[
		"an image of a server, its Dockerfile named with a suffix and its scripts in a folder",
		{
			paths: [
				"Dockerfile_alpine-core",
				"README.md",
				"root/etc/services.d/app/run",
				"root/usr/local/bin/start.sh",
			],
			readme: "# Jackett\n\nInstalls Jackett into a Linux container.\n",
		},
		["docker-image"],
	],
	[
		"a collection of Dockerfiles, one in each folder",
		{
			paths: [
				"argus/Dockerfile",
				"netbox/Dockerfile",
				"helm/Dockerfile",
				"README.md",
			],
			readme:
				"# Dockerfiles\n\nMy Dockerfiles, kept up to date with their upstream images.\n",
		},
		["docker-image"],
	],
	[
		"an image whose only code is in its examples and tests",
		{
			paths: [
				"Dockerfile",
				"examples/check.py",
				"tests/run.js",
				"docs/page.html",
			],
			readme: "# Slim browser\n\nA slim image for running browser tests.\n",
		},
		["docker-image"],
	],
	[
		"a Flask app with a Dockerfile is a web app, not an image",
		{
			paths: [
				"app.py",
				"requirements.txt",
				"Dockerfile",
				"templates/index.html",
			],
			files: { "requirements.txt": "Flask==3.0.0\n" },
			readme: "# Notes\n\nA notes site.\n",
		},
		["web-app"],
	],
	[
		"a static site with a Dockerfile that serves it is a web app, not an image",
		{
			paths: ["index.html", "style.css", "Dockerfile", "nginx.conf"],
			readme: "# Portfolio\n\nMy portfolio site.\n",
		},
		["web-app"],
	],
	[
		"a toy kernel",
		{
			paths: ["boot/boot.asm", "kernel/kernel.c", "linker.ld", "Makefile"],
			files: { Makefile: "run: os.iso\n\tqemu-system-x86_64 -cdrom os.iso\n" },
			readme: "# Tiny OS\n\nA small operating system kernel.\n",
		},
		["low-level"],
	],
	[
		"a CHIP-8 emulator",
		{
			paths: ["src/main.rs", "Cargo.toml"],
			topics: ["emulator", "chip8"],
			readme: "# chip8\n\nA CHIP-8 emulator.\n",
		},
		["low-level"],
	],
	[
		"a pull request",
		{
			pull: 42,
			paths: ["package.json", "index.html", "src/main.rs"],
			files: { "package.json": packageJson({ bin: { x: "x.js" } }) },
		},
		["contribution"],
	],
	[
		"a self-hosted service",
		{
			paths: ["docker-compose.yml", "install.sh", "server.go"],
			readme: "# Notes\n\nA self-hosted notes server.\n",
		},
		["self-hosted"],
	],
	[
		"a Home Assistant add-on repository whose Python package declares a command",
		{
			paths: [
				"repository.yaml",
				"phonon/config.yaml",
				"phonon/Dockerfile",
				"phonon/pyproject.toml",
				"phonon/wyoming_phonon/__init__.py",
			],
			files: {
				"phonon/pyproject.toml":
					'[build-system]\nrequires = ["setuptools"]\n[project.scripts]\nphonon = "wyoming_phonon.__main__:main"\n',
			},
			topics: ["hassio-addon", "home-assistant-addon"],
		},
		["self-hosted"],
	],
	[
		"a Home Assistant add-on found by its topic alone",
		{
			paths: ["addon/config.yaml", "addon/Dockerfile", "addon/run.sh"],
			topics: ["home-assistant-addon"],
		},
		["self-hosted"],
	],
	[
		"a KiCad keyboard",
		{
			paths: [
				"board.kicad_pro",
				"board.kicad_sch",
				"board.kicad_pcb",
				"bom.csv",
				"firmware/firmware.ino",
			],
		},
		["hardware"],
	],
	[
		// Measured on 8 real tools for EasyEDA: two that ship a sample project (`examples/`, `cases/`)
		// went from `cli` to `hardware+cli` when these files counted as PCB project files.
		"a command-line tool that ships a sample EasyEDA Pro 3 project",
		{
			paths: [
				"pyproject.toml",
				"tool/cli.py",
				"examples/demo/demo.eprj3",
				"examples/demo/pcb/PCB1.epcb2",
				"examples/demo/sch/Schematic1/P1.esch2",
			],
			files: {
				"pyproject.toml":
					'[project]\nname = "tool"\n\n[project.scripts]\ntool = "tool.cli:main"\n',
			},
		},
		["cli"],
	],
	[
		"a QMK keyboard with a case",
		{ paths: ["keymaps/default/keymap.c", "rules.mk", "case/case.step"] },
		["hardware"],
	],
	[
		"a 3D printed enclosure",
		{
			paths: ["case/lid.stl", "case/base.stl"],
			readme: "# Case\n\nA 3D printed case for the sensor.\n",
		},
		["hardware"],
	],
	[
		"a repository with nothing recognisable",
		{ paths: ["notes.txt", "todo.md"] },
		[],
	],
	["a hosted link and no files", { playable: "https://example.com/" }, []],
	["a README only", { readme: "# Hello\n\nThis is a project." }, []],
	["nothing at all", {}, []],
];

describe("detectType (synthetic projects)", () => {
	it.each(cases)("%s", (_name, project, expected) => {
		expect(detectType(inputOf(project)).types).toEqual(expected);
	});

	it("covers every one of the 17 project types", () => {
		const found = new Set(cases.flatMap(([, , types]) => types));
		expect([...found].sort()).toEqual(
			[
				"bot",
				"browser-extension",
				"cli",
				"contribution",
				"desktop-app",
				"docker-image",
				"game-download",
				"game-platform",
				"game-roblox",
				"game-web",
				"hardware",
				"library",
				"low-level",
				"mobile-app",
				"mod-plugin",
				"self-hosted",
				"web-app",
			].sort(),
		);
	});
});

describe("detectType details", () => {
	it("names every signal with its points and says why", () => {
		const detection = detectType(
			inputOf({
				paths: ["index.html"],
				playable: "https://me.github.io/site/",
			}),
		);
		expect(detection.signals).toEqual([
			{
				type: "web-app",
				points: 3,
				why: "an index.html at the top of the repository",
			},
			{ type: "web-app", points: 2, why: "the Playable URL is a web page" },
		]);
		expect(detection.scores).toEqual({ "web-app": 5 });
	});

	it("is confident about one clear type, unsure about two, and says low for none", () => {
		const clear = detectType(
			inputOf({
				paths: ["src/main.rs", "Cargo.toml"],
				files: { "Cargo.toml": "[[bin]]" },
			}),
		);
		expect(clear).toMatchObject({ types: ["cli"], confidence: "high" });
		const weak = detectType(inputOf({ paths: ["main.go"], topics: ["cli"] }));
		expect(weak).toMatchObject({ types: ["cli"], confidence: "medium" });
		const several = detectType(
			inputOf({
				paths: ["pyproject.toml", "mylib/__init__.py"],
				files: {
					"pyproject.toml": "[build-system]\n[project.scripts]\nx = 'y'\n",
				},
			}),
		);
		expect(several.types).toEqual(["cli", "library"]);
		expect(several.confidence).toBe("low");
		expect(detectType(inputOf({ paths: ["a.txt"] }))).toMatchObject({
			types: [],
			confidence: "low",
		});
	});

	it("does not let a mobile or desktop framework make a web app", () => {
		const react = packageJson({
			dependencies: { react: "18", "react-native": "0.73" },
		});
		const scores = detectType(
			inputOf({ paths: ["package.json"], files: { "package.json": react } }),
		).scores;
		expect(scores["web-app"]).toBe(0);
		expect(scores["mobile-app"]).toBe(4);
	});

	it("reads a Flutter project with a hosted site as a mobile app and a web app, and one without a site as a mobile app only", () => {
		const flutter = {
			paths: [
				"pubspec.yaml",
				"lib/main.dart",
				"web/index.html",
				"android/app/src/main/AndroidManifest.xml",
			],
			files: {
				"pubspec.yaml":
					"name: app\ndependencies:\n  flutter:\n    sdk: flutter\n",
			},
			languages: { Dart: 9000 },
		};
		expect(detectType(inputOf(flutter)).types).toEqual(["mobile-app"]);
		expect(
			detectType(inputOf({ ...flutter, playable: "https://o.github.io/app/" }))
				.types,
		).toEqual(["mobile-app", "web-app"]);
		expect(
			detectType(
				inputOf({
					...flutter,
					playable:
						"https://play.google.com/store/apps/details?id=com.example.app",
				}),
			).types,
		).toEqual(["mobile-app"]);
	});

	it("reads a Flutter project with iOS and Android folders, a hosted site and a README that builds for the web as both, and without that README line as a mobile app", () => {
		const flutter = {
			paths: [
				"pubspec.yaml",
				"lib/main.dart",
				"web/index.html",
				"android/app/src/main/AndroidManifest.xml",
				"ios/Runner.xcodeproj/project.pbxproj",
			],
			files: {
				"pubspec.yaml":
					"name: app\ndependencies:\n  flutter:\n    sdk: flutter\n",
			},
			languages: { Dart: 9000 },
			playable: "https://o.github.io/app/",
		};
		expect(detectType(inputOf(flutter)).types).toEqual(["mobile-app"]);
		expect(
			detectType(
				inputOf({
					...flutter,
					readme: "# App\n\nBuild it: run `flutter build web --release`.\n",
				}),
			).types,
		).toEqual(["mobile-app", "web-app"]);
		expect(
			detectType(
				inputOf({
					...flutter,
					playable: "",
					readme: "# App\n\nBuild it: run `flutter build web --release`.\n",
				}),
			).types,
		).toEqual(["mobile-app"]);
	});

	describe("a Flutter app for the desktop", () => {
		const flutter = "name: app\ndependencies:\n  flutter:\n    sdk: flutter\n";
		const desktop = {
			paths: [
				"app/pubspec.yaml",
				"app/lib/main.dart",
				"app/macos/Runner.xcodeproj/project.pbxproj",
				"app/windows/runner/main.cpp",
				"app/linux/runner/main.cc",
			],
			files: { "app/pubspec.yaml": flutter },
			languages: { Dart: 9000 },
			assets: ["App-1.0-setup.exe", "App-1.0.dmg", "App-1.0.AppImage"],
		};

		it("with folders for macOS, Windows and Linux only and installers in its release is a desktop app, not a mobile one", () => {
			expect(detectType(inputOf(desktop)).types).toEqual(["desktop-app"]);
		});

		it("is not also a command line tool because a Rust helper beside it has a binary target", () => {
			const detection = detectType(
				inputOf({
					...desktop,
					paths: [...desktop.paths, "worker/Cargo.toml", "worker/src/main.rs"],
					files: {
						...desktop.files,
						"worker/Cargo.toml":
							'[package]\nname = "worker"\n\n[[bin]]\nname = "worker"\npath = "src/main.rs"\n\n[dependencies]\nclap = "4"\n',
					},
				}),
			);
			expect(detection.types).toEqual(["desktop-app"]);
		});

		it("is found by its runner folders in a subfolder, as the mobile folders are", () => {
			expect(
				detectType(inputOf({ ...desktop, assets: undefined })).scores[
					"desktop-app"
				],
			).toBe(2);
		});

		it("does not take the Xcode project of the macOS runner for an iOS app", () => {
			const detection = detectType(
				inputOf({
					paths: ["macos/Runner.xcodeproj/project.pbxproj"],
				}),
			);
			expect(detection.scores["mobile-app"]).toBeUndefined();
		});

		it("is still a mobile app when it has the Android and iOS folders beside the desktop ones", () => {
			const detection = detectType(
				inputOf({
					...desktop,
					paths: [
						...desktop.paths,
						"app/android/app/src/main/AndroidManifest.xml",
						"app/ios/Runner.xcodeproj/project.pbxproj",
					],
					assets: undefined,
				}),
			);
			expect(detection.types[0]).toBe("mobile-app");
		});

		it("and a Flutter project with no platform folders at all is still a mobile app", () => {
			expect(
				detectType(
					inputOf({
						paths: ["pubspec.yaml", "lib/main.dart", "android/build.gradle"],
						files: { "pubspec.yaml": flutter },
						languages: { Dart: 9000 },
					}),
				).types,
			).toEqual(["mobile-app"]);
		});
	});

	it("takes a templates folder of HTML pages for a weak sign of a web app, never enough alone", () => {
		const alone = detectType(
			inputOf({ paths: ["scaffold.py", "templates/email.html"] }),
		);
		expect(alone.scores["web-app"]).toBe(2);
		expect(alone.types).toEqual([]);
		const withSite = detectType(
			inputOf({
				paths: ["scaffold.py", "templates/email.html"],
				playable: "https://example.com/",
			}),
		);
		expect(withSite.types).toEqual(["web-app"]);
		const notHtml = detectType(
			inputOf({ paths: ["templates/base.jinja", "templates/notes.md"] }),
		);
		expect(notHtml.scores["web-app"] ?? 0).toBe(0);
	});

	it("needs four points for a second type, so one weak sign beside a clear type adds none", () => {
		const base = {
			paths: ["package.json", "src/index.ts"],
			files: { "package.json": packageJson({ main: "dist/index.js" }) },
			playable: "https://www.npmjs.com/package/x",
		};
		const withMention = detectType(
			inputOf({
				...base,
				readme: "# x\n\nAlso usable as a VS Code extension.\n",
			}),
		);
		expect(withMention.scores["mod-plugin"]).toBe(2);
		expect(withMention.types).toEqual(["library"]);
	});

	describe("README words that ordinary projects use", () => {
		it.each([
			"# tool\n\nA tool that runs on any operating system.\n",
			"# filter\n\nApplies a convolution kernel to an image.\n",
			"# nb\n\nInstalls a Jupyter kernel.\n",
		])("do not make a low-level project of %j", (readme) => {
			const result = detectType(inputOf({ paths: ["main.py"], readme }));
			expect(result.types).not.toContain("low-level");
			expect(result.scores["low-level"]).toBe(2);
		});

		it("still count beside the signs of a real one", () => {
			const result = detectType(
				inputOf({
					paths: ["boot/boot.asm", "src/main.rs"],
					readme: "# os\n\nA hobby operating system.\n",
				}),
			);
			expect(result.types).toContain("low-level");
		});
	});

	describe("a Go command line tool", () => {
		const go = {
			paths: ["main.go", "cmd/root.go", "go.mod", "README.md"],
			files: {
				"go.mod":
					"module github.com/o/tool\n\ngo 1.21\n\nrequire (\n\tgithub.com/spf13/cobra v1.8.0\n)\n",
			},
		};

		it("is a command line tool by the cobra module in go.mod", () => {
			expect(detectType(inputOf(go)).types).toEqual(["cli"]);
		});

		it("is one by urfave/cli, written with its version suffix", () => {
			const urfave = {
				...go,
				paths: ["main.go", "go.mod"],
				files: { "go.mod": "require github.com/urfave/cli/v2 v2.27.1\n" },
			};
			expect(detectType(inputOf(urfave)).types).toEqual(["cli"]);
		});

		it("is still one when its roadmap mentions a VS Code extension", () => {
			const result = detectType(
				inputOf({
					...go,
					readme:
						"# tool\n\nA reference tool.\n\n## Roadmap\n\n- Integration: VS Code extension, shell plugins\n",
				}),
			);
			expect(result.types).toEqual(["cli"]);
		});

		it("is not made a plugin by a roadmap line alone, with no other sign of a command line tool", () => {
			const result = detectType(
				inputOf({
					paths: ["main.go", "README.md"],
					readme: "# tool\n\n- Integration: VS Code extension\n",
				}),
			);
			expect(result.types).not.toContain("mod-plugin");
		});

		it("reads a module path as the package it names only on a path that starts with a host", () => {
			const odd = detectType(
				inputOf({
					paths: ["main.go"],
					files: { "go.mod": "require local/cobra v1\n" },
				}),
			);
			expect(odd.scores.cli ?? 0).toBe(2);
		});
	});

	it("shows a sign against a type only when something argued for that type", () => {
		const web = detectType(inputOf({ paths: ["index.html"] }));
		expect(web.signals.some(({ points }) => points < 0)).toBe(false);
		const talk = detectType(
			inputOf({
				paths: ["notes.md"],
				readme: "# Notes\n\nA browser extension idea.\n",
			}),
		);
		expect(talk.scores["browser-extension"]).toBe(-1);
		expect(talk.types).toEqual([]);
	});

	it("does not call a private package a library", () => {
		const detection = detectType(
			inputOf({
				paths: ["package.json", "src/index.ts"],
				files: {
					"package.json": packageJson({ main: "index.js", private: true }),
				},
			}),
		);
		expect(detection.types).not.toContain("library");
	});

	describe("a library with a private site or docs package of its own", () => {
		// The shape of a published package with a demo page: the root package is the library, `site/` is a Vite app.
		const withSite: Project = {
			paths: [
				"package.json",
				"src/index.ts",
				"site/package.json",
				"site/index.html",
			],
			files: {
				"package.json": packageJson({
					main: "./dist/index.js",
					exports: { ".": "./dist/index.js" },
					types: "./dist/index.d.ts",
				}),
				"site/package.json": packageJson({
					private: true,
					devDependencies: { svelte: "5.0.0", vite: "8.0.0" },
				}),
			},
			playable: "https://demo.example.com/",
		};

		it("is still a library: the private package below the top does not take the points back", () => {
			const detection = detectType(inputOf(withSite));
			expect(detection.types).toContain("library");
			expect(detection.signals.some(({ points }) => points < 0)).toBe(false);
		});

		it("is also a web app when its demo is the Playable URL (both are read)", () => {
			expect(detectType(inputOf(withSite)).types).toEqual([
				"web-app",
				"library",
			]);
		});

		it("is a library alone when the Playable URL is its package page", () => {
			const detection = detectType(
				inputOf({ ...withSite, playable: "https://www.npmjs.com/package/x" }),
			);
			expect(detection.types).toEqual(["library"]);
		});

		it("is still not a library when the package at the top is private", () => {
			const app: Project = {
				...withSite,
				files: {
					...withSite.files,
					"package.json": packageJson({
						exports: { ".": "./dist/index.js" },
						private: true,
					}),
				},
			};
			expect(detectType(inputOf(app)).types).not.toContain("library");
		});
	});

	describe("a module published to JSR", () => {
		const jsr = {
			name: "@scope/pkg",
			version: "0.1.0",
			exports: "./src/index.ts",
		};

		it("is a library by the exports of its jsr.json", () => {
			const detection = detectType(
				inputOf({
					paths: ["jsr.json", "src/index.ts"],
					files: { "jsr.json": JSON.stringify(jsr) },
				}),
			);
			expect(detection.types).toEqual(["library"]);
			expect(detection.signals.map(({ why }) => why)).toContain(
				"jsr.json or deno.json declares the exports of a module, as a package published to JSR does",
			);
		});

		it("is a library by the exports of its deno.json", () => {
			const detection = detectType(
				inputOf({
					paths: ["deno.json", "mod.ts"],
					files: { "deno.json": JSON.stringify(jsr) },
				}),
			);
			expect(detection.types).toEqual(["library"]);
		});

		it("is not a library by a deno.json that has tasks and imports and no exports", () => {
			const detection = detectType(
				inputOf({
					paths: ["deno.json", "main.ts"],
					files: {
						"deno.json": JSON.stringify({
							tasks: { start: "deno run main.ts" },
							imports: { std: "jsr:@std/assert@1" },
						}),
					},
				}),
			);
			expect(detection.types).toEqual([]);
		});
	});

	describe("a repository of Home Assistant add-ons", () => {
		const addOn: Project = {
			paths: [
				"repository.yaml",
				"phonon/config.yaml",
				"phonon/Dockerfile",
				"phonon/pyproject.toml",
				"phonon/wyoming_phonon/__init__.py",
				"tests/__init__.py",
			],
			files: {
				"phonon/pyproject.toml":
					'[build-system]\nrequires = ["setuptools"]\n[project.scripts]\nphonon = "x:main"\n',
			},
		};

		it("names the repository file as the reason it is self-hosted software", () => {
			const detection = detectType(inputOf(addOn));
			expect(detection.types).toEqual(["self-hosted"]);
			expect(detection.signals.map(({ why }) => why)).toContain(
				"a repository.yaml at the top, which makes a repository of Home Assistant add-ons",
			);
		});

		it("takes back the points its console script and package folder gave a command line tool and a library", () => {
			const detection = detectType(inputOf(addOn));
			expect(detection.scores.cli).toBe(0);
			expect(detection.scores.library).toBe(1);
			expect(detection.types).not.toContain("cli");
			expect(detection.types).not.toContain("library");
		});

		describe("with a web framework", () => {
			// The shape of dibi73/ha-bookstack-rag-addon (FastAPI behind an add-on's own page), which was
			// typed a web app when its topics were taken away: web-app 3 for the framework against
			// self-hosted 3 for the repository file, and a tie goes to the type that comes first.
			const withFastApi: Project = {
				paths: [
					"repository.yaml",
					"bookstack-rag/config.yaml",
					"bookstack-rag/Dockerfile",
					"bookstack-rag/requirements.txt",
					"bookstack-rag/app/main.py",
				],
				files: {
					"bookstack-rag/requirements.txt": "fastapi==0.115\nuvicorn\n",
				},
			};
			const reason =
				"a repository of Home Assistant add-ons: the web framework serves the add-on's own page inside Home Assistant, it is not a site to host";

			it("takes the framework's points back from a web app, and says why", () => {
				const detection = detectType(inputOf(withFastApi));
				expect(detection.signals.map(({ why }) => why)).toContain(reason);
				expect(detection.scores["web-app"]).toBe(0);
				expect(detection.types).toEqual(["self-hosted"]);
			});

			it("does the same for an ASP.NET project file, which gave a web app 4 points and a second type", () => {
				const detection = detectType(
					inputOf({
						paths: [
							"repository.yaml",
							"bridge/config.yaml",
							"bridge/Dockerfile",
							"bridge/Bridge.csproj",
							"docker-compose.yml",
						],
						files: {
							"bridge/Bridge.csproj":
								'<Project Sdk="Microsoft.NET.Sdk.Web"><PropertyGroup/></Project>',
						},
					}),
				);
				expect(detection.signals.map(({ why }) => why)).toContain(reason);
				expect(detection.types).toEqual(["self-hosted"]);
			});

			it("leaves the same project a web app when it is not a repository of add-ons", () => {
				const { paths = [], files } = withFastApi;
				const without = detectType(
					inputOf({
						paths: paths.filter((path) => path !== "repository.yaml"),
						files,
					}),
				);
				expect(without.signals.map(({ why }) => why)).not.toContain(reason);
				expect(without.scores["web-app"]).toBe(3);
				// a repository.yaml that is not at the top is not the add-on repository's
				const nested = detectType(
					inputOf({
						paths: ["docs/repository.yaml", ...paths.slice(1)],
						files,
					}),
				);
				expect(nested.signals.map(({ why }) => why)).not.toContain(reason);
				expect(nested.scores["web-app"]).toBe(3);
			});
		});

		it("reads repository.json and repository.yml too, and only at the top", () => {
			for (const file of ["repository.json", "repository.yml"]) {
				expect(
					detectType(inputOf({ paths: [file, "a/config.yaml"] })).types,
				).toEqual(["self-hosted"]);
			}
			expect(
				detectType(inputOf({ paths: ["docs/repository.yaml"] })).types,
			).toEqual([]);
		});

		it("does not read a topic about a Home Assistant app as an add-on: it is as often a phone app", () => {
			expect(
				detectType(
					inputOf({
						paths: ["app/build.gradle"],
						topics: ["home-assistant-app"],
					}),
				).types,
			).not.toContain("self-hosted");
		});
	});

	describe("one Home Assistant add-on with no repository.yaml", () => {
		// Counted on 49 saved add-on repositories: 3 have no repository file, and with no topics two of them
		// were untyped (an add-on in a folder) and one a Docker image (an add-on at the top, in shell). The
		// three have a config.yaml beside a Dockerfile and a DOCS.md, an apparmor.txt or a build.yaml.
		const reason =
			"a folder with a Home Assistant add-on's files: config.yaml, a Dockerfile and its documentation";
		const inAFolder: Project = {
			paths: [
				"gitea_runner/config.yaml",
				"gitea_runner/Dockerfile",
				"gitea_runner/DOCS.md",
				"gitea_runner/translations/en.yaml",
				"project.json",
			],
		};

		it("types an add-on in a folder self-hosted by its files, and says which", () => {
			const detection = detectType(inputOf(inAFolder));
			expect(detection.types).toEqual(["self-hosted"]);
			expect(detection.signals.map(({ why }) => why)).toContain(reason);
		});

		it("types an add-on at the top self-hosted, not a Docker image or a command", () => {
			// the shape of stuartparmenter/rtl433-addon: a script of its own at the top and a Dockerfile
			const detection = detectType(
				inputOf({
					paths: [
						"config.yaml",
						"build.yaml",
						"Dockerfile",
						"run.sh",
						"README.md",
					],
					languages: { Shell: 3000, Dockerfile: 1800 },
				}),
			);
			expect(detection.types).toEqual(["self-hosted"]);
			expect(detection.scores["docker-image"]).toBe(0);
			expect(detection.scores.cli).toBeLessThan(3);
		});

		it("takes the points of a web framework back from a web app", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"bookstack/config.yaml",
						"bookstack/Dockerfile",
						"bookstack/apparmor.txt",
						"bookstack/requirements.txt",
						"bookstack/app/main.py",
					],
					files: { "bookstack/requirements.txt": "fastapi==0.115\nuvicorn\n" },
				}),
			);
			expect(detection.scores["web-app"]).toBe(0);
			expect(detection.types).toEqual(["self-hosted"]);
		});

		it("reads each of the three kinds of third file, and config.json and config.yml", () => {
			for (const [config, third] of [
				["config.yaml", "DOCS.md"],
				["config.yml", "apparmor.txt"],
				["config.json", "build.json"],
				["CONFIG.YAML", "docs.md"],
			] as const) {
				expect(
					detectType(
						inputOf({
							paths: [`app/${config}`, "app/Dockerfile", `app/${third}`],
						}),
					).types,
				).toEqual(["self-hosted"]);
			}
		});

		it("does not read a config.yaml beside a Dockerfile alone: a bot has both", () => {
			const detection = detectType(
				inputOf({
					paths: ["config.yaml", "Dockerfile", "src/bot.py", "README.md"],
					languages: { Python: 4000 },
				}),
			);
			expect(detection.signals.map(({ why }) => why)).not.toContain(reason);
			expect(detection.types).not.toContain("self-hosted");
		});

		it("needs the files in one folder, not spread over the repository", () => {
			for (const paths of [
				["config.yaml", "app/Dockerfile", "app/DOCS.md"],
				["app/config.yaml", "web/Dockerfile", "docs/DOCS.md"],
				["a/config.yaml", "a/DOCS.md", "b/Dockerfile"],
			]) {
				const detection = detectType(inputOf({ paths }));
				expect(detection.signals.map(({ why }) => why)).not.toContain(reason);
			}
		});

		it("leaves a repository that has a repository.yaml to that file, and counts nothing twice", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"repository.yaml",
						"app/config.yaml",
						"app/Dockerfile",
						"app/DOCS.md",
					],
				}),
			);
			expect(detection.signals.map(({ why }) => why)).not.toContain(reason);
			expect(detection.scores["self-hosted"]).toBe(3);
		});
	});

	describe("a Swift package is a library, or a command, by what its Package.swift declares", () => {
		// Measured on 10 recent repositories under swift-package-manager (9 libraries and SDKs, 1 command line tool,
		// none typed) and the 521 of the survey: 8 libraries and 1 tool typed, GitPulse and Sortie (Swift tools that
		// start in an @main type, which no file name shows) typed `cli`, no other repository changed.
		const swift = (products: string) =>
			`// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(\n\tname: "Kit",\n\tproducts: [${products}],\n\ttargets: [.target(name: "Kit")]\n)\n`;
		const tree = ["Package.swift", "Sources/Kit/Kit.swift", "README.md"];

		it("types a package with a library product a library", () => {
			const detection = detectType(
				inputOf({
					paths: tree,
					files: {
						"Package.swift": swift('.library(name: "Kit", targets: ["Kit"])'),
					},
				}),
			);
			expect(detection.types).toEqual(["library"]);
			expect(detection.signals.map(({ why }) => why)).toContain(
				"a Swift package that declares a library product",
			);
		});

		it("types a package with an executable a command line tool, whatever its entry file is called", () => {
			for (const product of [
				'.executable(name: "tool", targets: ["Tool"])',
				'.executableTarget(name: "tool")',
			]) {
				const detection = detectType(
					inputOf({
						paths: ["Package.swift", "Sources/Tool/Tool.swift"],
						files: { "Package.swift": swift(product) },
					}),
				);
				expect(detection.types).toEqual(["cli"]);
			}
		});

		it("types a package that has both by its tool, and keeps the guess uncertain", () => {
			const detection = detectType(
				inputOf({
					paths: tree,
					files: {
						"Package.swift": swift(
							'.library(name: "Kit", targets: ["Kit"]), .executable(name: "kit", targets: ["KitTool"])',
						),
					},
				}),
			);
			expect(detection.types).toEqual(["cli"]);
			expect(detection.confidence).not.toBe("high");
		});

		it("reads only the Package.swift at the top: an app's local package is not the app", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"App.xcodeproj/project.pbxproj",
						"Packages/Core/Package.swift",
						"Packages/Core/Sources/Core/Core.swift",
					],
					files: {
						"Packages/Core/Package.swift": swift(
							'.library(name: "Core", targets: ["Core"])',
						),
					},
				}),
			);
			expect(detection.types).not.toContain("library");
			expect(detection.types).not.toContain("cli");
			expect(detection.signals.map(({ why }) => why)).not.toContain(
				"a Swift package that declares a library product",
			);
		});

		it("does not type a package that declares neither", () => {
			expect(
				detectType(
					inputOf({ paths: tree, files: { "Package.swift": swift("") } }),
				).types,
			).toEqual([]);
		});
	});

	describe("a tool written as shell scripts: a script of its own at the top of a mostly shell repository", () => {
		// Measured on 39 recent repositories under shell, bash, swift-package-manager and argument-parser and the 521 of
		// the survey: a sing-box manager, an audit suite and a HandBrake wrapper typed `cli`, and a repository of
		// dotfiles changed from one wrong type to another; a GUI whose only top script is an install.sh and a tar
		// wrapper whose top scripts are all installers (one is called quick-install.sh) stay untyped.
		const shell = { Shell: 9000 };

		it.each([
			["audit_suite.sh", ["audit_suite.sh", "modules/check.sh", "README.md"]],
			["encode.sh", ["encode.sh", "tests/run.sh", "README.md"]],
			["s.sh", ["s.sh", "Makefile", "src/10_runtime.sh"]],
			["a .bash script", ["tool.bash", "README.md"]],
		])("types %s as a command line tool", (_name, paths) => {
			const detection = detectType(inputOf({ paths, languages: shell }));
			expect(detection.types).toEqual(["cli"]);
			expect(detection.signals.map(({ why }) => why)).toContain(
				"mostly shell code, with a script of its own at the top of the repository",
			);
		});

		it.each([
			"install.sh",
			"Install.sh",
			"uninstall.sh",
			"quick-install.sh",
			"install-deps.sh",
			"installer.sh",
			"setup.sh",
			"run_setup.sh",
			"bootstrap.sh",
			"build.sh",
			"run-tests.sh",
			"test.sh",
			"deploy.sh",
		])("does not take %s, which is not the program, for one", (script) => {
			expect(
				detectType(
					inputOf({
						paths: [script, "README.md", "lang/en.sh"],
						languages: shell,
					}),
				).types,
			).toEqual([]);
		});

		it("needs the script at the top: scripts in a folder are a project's helpers", () => {
			expect(
				detectType(
					inputOf({ paths: ["scripts/run.sh", "README.md"], languages: shell }),
				).types,
			).toEqual([]);
		});

		it("needs a mostly shell repository: a shell script among a JavaScript project's files is not the program", () => {
			const detection = detectType(
				inputOf({
					paths: ["deploy-notes.sh", "README.md", "src/app.js"],
					languages: { JavaScript: 9000, Shell: 100 },
				}),
			);
			expect(detection.signals.map(({ why }) => why)).not.toContain(
				"mostly shell code, with a script of its own at the top of the repository",
			);
		});
	});

	describe("a browser game that sets no topic: a game script beside an index.html", () => {
		// Measured on 31 recent web games found by their topics, taken without the topics: 26 were not typed as web
		// games, 17 of them as web apps (an index.html is 3 points of a web app). A `game.js`, a `game.ts` or a `game/` or
		// `games/` folder of scripts or pages beside an index.html fixed 8 of the 17 and 4 that had no type; none of the
		// other 509 repositories changed.
		const game = "# Mario\n\nA four-level fan game in the browser.\n";

		it.each([
			[
				"a game.js at the top",
				["index.html", "game.js", "style.css"],
				{ readme: game },
			],
			[
				"a src/game.ts of a Vite project",
				["index.html", "package.json", "src/game.ts", "src/main.ts"],
				{
					readme: game,
					files: { "package.json": '{"devDependencies":{"vite":"6.0.0"}}' },
				},
			],
			[
				"a folder of game pages",
				["index.html", "games/snake.html", "games/tank-battle.html"],
				{ readme: "# Mini games\n\nA collection of small games.\n" },
			],
			[
				"a folder of scripts called game",
				["index.html", "package.json", "src/game/ai.ts", "src/game/combat.ts"],
				{
					readme: "# Battle\n\nA battle simulator game.\n",
					files: { "package.json": '{"dependencies":{"react":"19.0.0"}}' },
				},
			],
			[
				"a page inside a game folder and nothing else",
				["game/index.html", "game/src/main.ts"],
				{},
			],
		])("types %s as a web game, not a web app", (_name, paths, more) => {
			const detection = detectType(inputOf({ paths, ...more }));
			expect(detection.types).toEqual(["game-web"]);
			expect(detection.signals.map(({ why }) => why)).toContain(
				"a game script (game.js, game.ts or a game or games folder of scripts or pages) beside an index.html",
			);
		});

		it("needs the page: a game.js with no index.html is a script of a server or a tool", () => {
			const detection = detectType(
				inputOf({
					paths: ["package.json", "server/game.js", "server/index.js"],
					files: { "package.json": '{"dependencies":{"express":"5.0.0"}}' },
				}),
			);
			expect(detection.types).not.toContain("game-web");
			expect(detection.signals.map(({ why }) => why)).not.toContain(
				"a game script (game.js, game.ts or a game or games folder of scripts or pages) beside an index.html",
			);
		});

		it("needs the script's own name: gamepad, game-state, games.json and a folder named for something else are not it", () => {
			for (const paths of [
				["index.html", "src/gamepad.ts"],
				["index.html", "src/game-state.ts"],
				["index.html", "data/games.json"],
				["index.html", "src/endgame/score.ts"],
				["index.html", "src/videogame.ts", "src/gamelib/util.ts"],
			]) {
				expect(
					detectType(inputOf({ paths })).signals.map(({ why }) => why),
				).not.toContain(
					"a game script (game.js, game.ts or a game or games folder of scripts or pages) beside an index.html",
				);
			}
		});

		it("leaves a web app that is not a game a web app", () => {
			const detection = detectType(
				inputOf({
					paths: ["index.html", "package.json", "src/App.tsx", "src/main.tsx"],
					files: { "package.json": '{"dependencies":{"react":"19.0.0"}}' },
					readme: "# Notes\n\nA notes app.\n",
				}),
			);
			expect(detection.types).toEqual(["web-app"]);
		});
	});

	describe("an integration or a card for HACS is self-hosted software", () => {
		// Measured on 35 public repositories under `hacs`, `home-assistant-custom-component`, `lovelace-card` and
		// `home-assistant-integration`: all 35 have a `hacs.json`, 27 are integrations and 8 are cards, and 14 were typed
		// hardware, self-hosted, a library, a web app, a command line tool or a low-level project by their README words,
		// a Python package folder, a console script or an `index.html`; 21 had no type.
		const integration: Project = {
			paths: [
				"hacs.json",
				"README.md",
				"custom_components/heater/manifest.json",
				"custom_components/heater/__init__.py",
				"custom_components/heater/sensor.py",
				"pyproject.toml",
				"heater_api/__init__.py",
				"heater_api/cli.py",
			],
			files: {
				"pyproject.toml":
					'[build-system]\nrequires = ["setuptools"]\n[project]\ndependencies = ["click"]\n[project.scripts]\nheater = "heater_api.cli:main"\n',
			},
			readme: "# Heater\n\nA Home Assistant integration for a heat pump.\n",
		};

		it("types an integration self-hosted and names the two files", () => {
			const detection = detectType(inputOf(integration));
			expect(detection.types).toEqual(["self-hosted"]);
			expect(detection.signals.map(({ why }) => why)).toEqual(
				expect.arrayContaining([
					"a hacs.json at the top, which makes a repository for HACS (Home Assistant's community store)",
					"a Home Assistant integration (custom_components/<name>/manifest.json)",
				]),
			);
		});

		it("takes a console script and a package folder back from a command line tool and a library", () => {
			const detection = detectType(inputOf(integration));
			expect(detection.types).not.toContain("cli");
			expect(detection.types).not.toContain("library");
			expect(detection.scores.cli ?? 0).toBeLessThan(4);
			expect(detection.scores.library ?? 0).toBeLessThan(4);
		});

		it("types a dashboard card, which has a hacs.json and no integration folder", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"hacs.json",
						"README.md",
						"dist/usage-card.js",
						"src/usage-card.ts",
					],
				}),
			);
			expect(detection.types).toEqual(["self-hosted"]);
		});

		it("is not made a web app by an index.html of a project page, or a hardware or low-level project by words of its README", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"hacs.json",
						"index.html",
						"custom_components/ble_strap/manifest.json",
						"custom_components/ble_strap/__init__.py",
					],
					readme:
						"# Strap\n\nBluetooth LE, no soldering, no firmware flash, no bootloader needed.\n",
				}),
			);
			expect(detection.types).toEqual(["self-hosted"]);
		});

		it("reads an integration with no hacs.json too (4 points is the bar of a type alone)", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"custom_components/heater/manifest.json",
						"custom_components/heater/__init__.py",
					],
				}),
			);
			expect(detection.types).toEqual(["self-hosted"]);
		});

		it("needs the files at the top: a hacs.json or a custom_components folder inside another folder is not a repository for HACS", () => {
			expect(detectType(inputOf({ paths: ["docs/hacs.json"] })).types).toEqual(
				[],
			);
			expect(
				detectType(
					inputOf({ paths: ["docs/custom_components/heater/manifest.json"] }),
				).types,
			).toEqual([]);
		});

		it("leaves a Python client for a smart home hub, with no HACS file, as the library it is", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"pyproject.toml",
						"hubclient/__init__.py",
						"hubclient/api.py",
						"tests/test_api.py",
					],
					files: {
						"pyproject.toml":
							'[build-system]\nrequires = ["hatchling"]\n[project]\nname = "hubclient"\n',
					},
					readme:
						"# hubclient\n\nA Python client for a smart home hub: `pip install hubclient`.\n",
				}),
			);
			expect(detection.types).toEqual(["library"]);
		});

		it("does not take a command line tool of someone who uses Home Assistant for an integration", () => {
			const detection = detectType(
				inputOf({
					paths: ["pyproject.toml", "src/tool/cli.py", "README.md"],
					files: {
						"pyproject.toml":
							'[build-system]\nrequires = ["hatchling"]\n[project.scripts]\ntool = "tool.cli:main"\n',
					},
					readme: "# tool\n\nPushes data to Home Assistant.\n",
				}),
			);
			expect(detection.types).toEqual(["cli"]);
		});
	});

	it("is not made a hardware project by test data that is named like a bill of materials", () => {
		const detection = detectType(
			inputOf({
				paths: [
					"pyproject.toml",
					"src/cli.py",
					"tests/fixtures/syntaxgate_corpus/bom.go.txt",
					"tests/fixtures/board.kicad_pcb",
				],
				files: {
					"pyproject.toml":
						'[project.scripts]\nchad = "chad.cli:main"\n[build-system]\nrequires = ["hatchling"]\n',
				},
			}),
		);
		expect(detection.types).toEqual(["cli"]);
		expect(detection.scores.hardware ?? 0).toBe(0);
	});

	describe("an Arduino library is a library, not a hardware project", () => {
		// Measured on 23 public repositories with the topic `arduino-library`: all 23 were typed `hardware`
		// by the README's words, a topic and a sketch outside `examples/` (`extras/`, a root `platformio.ini`);
		// 22 have a `library.properties` and none has a board file. Of 8 that ship a board too, 2 have one.
		const library = [
			"library.properties",
			"keywords.txt",
			"src/Sensor.h",
			"src/Sensor.cpp",
			"examples/Basic/Basic.ino",
			"extras/Test/Test.ino",
			"platformio.ini",
		];
		const readme =
			"# Sensor\n\nAn Arduino library for the BME280 sensor on an ESP32.\n";

		it("is typed a library by its manifest, whatever its README and sketches say", () => {
			const detection = detectType(
				inputOf({ paths: library, readme, topics: ["arduino", "esp32"] }),
			);
			expect(detection.types).toEqual(["library"]);
		});

		it("is also hardware when it ships its own board", () => {
			const detection = detectType(
				inputOf({
					paths: [
						...library,
						"hardware/board.kicad_pro",
						"hardware/board.kicad_pcb",
					],
					readme,
				}),
			);
			expect(detection.types).toContain("library");
			expect(detection.types).toContain("hardware");
		});

		it("is told by a manifest at the top, not by one in a folder", () => {
			const detection = detectType(
				inputOf({
					paths: ["firmware/vendor-lib/library.properties", "main.ino"],
					readme,
					topics: ["arduino", "esp32"],
				}),
			);
			expect(detection.types).toEqual(["hardware"]);
		});
	});

	describe("a tool for hardware designers is not a hardware project", () => {
		// Measured on 21 real tools for KiCad and EasyEDA (a PCB checker, an agent skill, an MCP server): 13 were
		// typed `hardware`, by the sample boards they ship and by a README that names PCBs, and so were asked
		// for a bill of materials, PCB files and a wiring diagram. 3 still are: one has firmware of its own,
		// one has a folder of evaluation boards (`evals/`), one has a few board files outside the samples.
		const hardwareFiles = [
			"board.kicad_pcb",
			"board.kicad_sch",
			"gerbers.zip",
			"bom.csv",
			"sketch.ino",
			"platformio.ini",
			"case.stl",
		];
		const sampleFolders = [
			"examples",
			"example",
			"samples",
			"templates",
			"tests",
		];

		it.each(
			sampleFolders.flatMap((folder) =>
				hardwareFiles.map((file) => [folder, file] as const),
			),
		)("ignores %s/demo/%s", (folder, file) => {
			const detection = detectType(
				inputOf({ paths: [`${folder}/demo/${file}`] }),
			);
			expect(detection.scores.hardware ?? 0).toBe(0);
		});

		it.each(hardwareFiles)(
			"still counts %s in a project's own folder",
			(file) => {
				const detection = detectType(inputOf({ paths: [`hardware/${file}`] }));
				expect(detection.scores.hardware ?? 0).toBeGreaterThan(0);
			},
		);

		it("counts a folder that only has a sample folder's name inside its own", () => {
			const detection = detectType(
				inputOf({ paths: ["hardware/examples-board/board.kicad_pcb"] }),
			);
			expect(detection.types).toEqual(["hardware"]);
		});

		it("counts the enclosures of a folder named cases, which is not a folder of samples", () => {
			const detection = detectType(
				inputOf({ paths: ["cases/lid.stl", "cases/base.stl"] }),
			);
			expect(detection.types).toEqual(["hardware"]);
		});

		it("is not made a hardware project by the sample boards of a PCB checker", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"pyproject.toml",
						"pcb_doctor/cli.py",
						"examples/demo-board/gerber.zip",
						"examples/demo-board/bom-basis.csv",
					],
					files: {
						"pyproject.toml":
							'[project.scripts]\npcb-doctor = "pcb_doctor.cli:main"\n[build-system]\nrequires = ["hatchling"]\n',
					},
					readme: "# pcb-doctor\n\nChecks a PCB design before you order it.\n",
				}),
			);
			expect(detection.types).toEqual(["cli"]);
			expect(detection.scores.hardware ?? 0).toBe(3);
		});

		it("is not made a hardware project by an agent skill that works on PCBs", () => {
			const detection = detectType(
				inputOf({
					paths: ["SKILL.md", "scripts/route.py"],
					readme:
						"# PCB design skill\n\nAn agent skill for KiCad: it lays out a PCB and checks the bill of materials.\n",
				}),
			);
			expect(detection.types).not.toContain("hardware");
		});

		it("finds the skill file in a folder of skills, as a plugin keeps them", () => {
			const detection = detectType(
				inputOf({
					paths: ["skills/easyeda-pcb-design/SKILL.md"],
					readme: "# EasyEDA\n\nA skill for PCB design.\n",
				}),
			);
			expect(detection.types).not.toContain("hardware");
		});

		it("keeps a board that has a skill file beside its design files", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"hardware/board.kicad_pro",
						"hardware/board.kicad_pcb",
						"skills/build/SKILL.md",
					],
					readme: "# Board\n\nA PCB for a macropad.\n",
				}),
			);
			expect(detection.types).toEqual(["hardware"]);
			expect(detection.scores.hardware).toBe(5);
		});

		// Measured: 2 real hardware projects (a macropad and a light meter) keep skills in `.claude/` and
		// `.agents/` for the agent that helped build them; 14 tools ship theirs in a visible folder.
		it.each([".claude/skills/build/SKILL.md", ".agents/skills/build/SKILL.md"])(
			"does not take %s, a skill the project uses, for one it ships",
			(skill) => {
				const detection = detectType(
					inputOf({
						paths: [skill],
						readme: "# Macropad\n\nA PCB for a macropad.\n",
					}),
				);
				expect(detection.types).toEqual(["hardware"]);
				expect(detection.scores.hardware).toBe(3);
			},
		);

		it("does not take a file named like a skill file for one", () => {
			const detection = detectType(
				inputOf({
					paths: ["docs/SKILLS.md", "docs/skill.md.txt"],
					readme: "# Notes\n\nA PCB with an Arduino.\n",
				}),
			);
			expect(detection.types).toEqual(["hardware"]);
		});
	});

	describe("electronics named in the README: where it counts", () => {
		// Measured on 1353 saved repositories (2026-12-17): 147 typed hardware, 128 by more than the README's words and 19 by
		// the README's words alone. Of those 19, 2 are hardware (an ESPHome mod of a soundbar, firmware for an Arduino
		// Opta), 7 are software for electronics and 10 are not about electronics (profile READMEs, MCP servers, an
		// installer, a YouTube tool, a phone tool whose opening says "No Arduino, no ESP32"). The 2 name it in the opening.
		const typed = (readme: string) => detectType(inputOf({ readme })).types;

		it.each([
			[
				"the tagline",
				"# Soundbar\n\nAn ESP32-C3 ESPHome mod for a Bose soundbar.\n",
			],
			[
				"the title",
				"# Arduino Opta controller\n\nFirmware with a web dashboard.\n",
			],
			[
				"a heading",
				"# Macropad\n\nA small keyboard.\n\n## PCB\n\nDesigned in a day.\n",
			],
			[
				"a heading of a bill of materials",
				"# Lamp\n\nA desk lamp.\n\n## Bill of materials\n\n- a switch\n",
			],
		])("%s is where the README says what the project is", (_name, readme) => {
			expect(typed(readme)).toEqual(["hardware"]);
		});

		it.each([
			[
				"a profile README that lists skills",
				"# Hi\n\nI am a developer.\n\nI write Python and a little Arduino and ESP32 on the side.\n",
			],
			[
				"an MCP server that lists what it can search",
				"# Search server\n\nA server that searches a forum for recipes.\n\nIt also works with Arduino boards.\n",
			],
			[
				"a tool that says what it does not need",
				"# Phone driver\n\nDrive a phone from a PC with a USB cable.\n\nThere is no need for an ESP32 or a PCB.\n",
			],
		])("%s: a word further down is not enough", (_name, readme) => {
			expect(typed(readme)).toEqual([]);
		});

		it("a repository topic or a file still types it, whatever the README says", () => {
			expect(
				detectType(
					inputOf({
						readme:
							"# Tool\n\nA command line tool.\n\nIt flashes an Arduino.\n",
						topics: ["arduino"],
					}),
				).types,
			).toEqual(["hardware"]);
			expect(
				detectType(
					inputOf({
						readme:
							"# Tool\n\nA command line tool.\n\nIt flashes an Arduino.\n",
						paths: ["board/main.kicad_pcb", "board/main.kicad_sch"],
					}),
				).types,
			).toContain("hardware");
		});
	});

	it("ignores files under other people's folders", () => {
		const detection = detectType(
			inputOf({
				paths: ["node_modules/x/project.godot", "vendor/y/fabric.mod.json"],
			}),
		);
		expect(detection.types).toEqual([]);
	});

	it("ignores a manifest that could not be read", () => {
		const input = inputOf({ paths: ["package.json"] });
		input.files = {
			"package.json": { ok: false, why: { reason: "not-found" } },
		};
		expect(detectType(input).types).toEqual([]);
	});

	it("ignores a package.json that is not JSON", () => {
		const detection = detectType(
			inputOf({ paths: ["package.json"], files: { "package.json": "{ nope" } }),
		);
		expect(detection.types).toEqual([]);
	});

	it("orders the detected types by score, best first", () => {
		const detection = detectType(
			inputOf({
				paths: ["index.js", "package.json", "public/index.html"],
				files: {
					"package.json": packageJson({
						dependencies: { "discord.js": "^14", express: "^4" },
					}),
				},
				playable: "https://my-bot.example.com/",
			}),
		);
		expect(detection.types).toEqual(["web-app", "bot"]);
		expect(detection.scores["web-app"] ?? 0).toBeGreaterThan(
			detection.scores.bot ?? 0,
		);
	});

	describe("server frameworks of other ecosystems make a web app", () => {
		// Hand-made manifests in the shape of each framework's project, with no hosted link.
		it.each([
			[
				"a Phoenix app",
				"mix.exs",
				'defp deps do\n  [{:phoenix, "~> 1.7"}, {:ecto_sql, "~> 3.10"}]\nend',
			],
			[
				"a Rails app",
				"Gemfile",
				"source 'https://rubygems.org'\ngem 'rails', '~> 7.1'\n",
			],
			["a Sinatra app", "Gemfile", 'gem "sinatra"\n'],
			[
				"a Laravel app",
				"composer.json",
				'{"require":{"php":"^8.2","laravel/framework":"^11.0"}}',
			],
			[
				"an ASP.NET site",
				"Site.csproj",
				'<Project Sdk="Microsoft.NET.Sdk.Web"><PropertyGroup/></Project>',
			],
			[
				"a Blazor WebAssembly app",
				"App.csproj",
				'<Project Sdk="Microsoft.NET.Sdk.BlazorWebAssembly"></Project>',
			],
			[
				"a Spring Boot web app",
				"pom.xml",
				"<dependency><artifactId>spring-boot-starter-web</artifactId></dependency>",
			],
			[
				"a Spring Boot app in a Gradle build",
				"build.gradle.kts",
				'implementation("org.springframework.boot:spring-boot-starter-webflux")',
			],
		])("%s", (_name, path, text) => {
			expect(
				detectType(inputOf({ paths: [path], files: { [path]: text } })).types,
			).toEqual(["web-app"]);
		});

		it("Laravel's artisan file alone is enough", () => {
			expect(detectType(inputOf({ paths: ["artisan"] })).types).toEqual([
				"web-app",
			]);
		});

		it.each([
			["a Gemfile of a gem", "Gemfile", 'gem "rails-i18n"\ngem "rake"\n'],
			[
				"a console project",
				"Tool.csproj",
				'<Project Sdk="Microsoft.NET.Sdk"></Project>',
			],
			["a Maven library", "pom.xml", "<artifactId>commons-lang3</artifactId>"],
			[
				"a mix project with no web framework",
				"mix.exs",
				'[{:jason, "~> 1.4"}]',
			],
		])("%s is not one", (_name, path, text) => {
			expect(
				detectType(inputOf({ paths: [path], files: { [path]: text } })).types,
			).not.toContain("web-app");
		});
	});

	describe("a repository of several Minecraft packs, with a helper tool beside them", () => {
		// Measured on 59 saved repositories with a `pack.mcmeta`: 14 hold two or more, and 2 of those were not
		// typed a mod or plugin, because a single `pack.mcmeta` (3 points) ties with a tool's one signal and the
		// earlier type wins.
		const versions = [
			"Item Giver 1.20/pack.mcmeta",
			"Item Giver 1.21/pack.mcmeta",
			"Item Giver 1.21/data/giver/function/give.mcfunction",
		];

		it("a pack for each game version beside a WPF updater is a mod or plugin, not a desktop app", () => {
			const detection = detectType(
				inputOf({
					paths: [
						...versions,
						"Tools/Updater/App.xaml",
						"Tools/Updater/App.xaml.cs",
					],
					readme:
						"# Item Giver\n\nA Minecraft data pack that gives random items.\n",
				}),
			);
			expect(detection.types).toEqual(["mod-plugin"]);
			expect(detection.scores["desktop-app"]).toBe(3);
		});

		it("a data pack beside the script that builds it is a mod or plugin, not a command line tool", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"pack.mcmeta",
						"optional/extra-resourcepack/pack.mcmeta",
						"data/void/worldgen/noise_settings/void.json",
						"build.py",
					],
					readme:
						"# Void world\n\nA Minecraft data pack.\n\n## Build\n\n```\npython3 build.py --version 1.21\n```\n",
				}),
			);
			expect(detection.types).toEqual(["mod-plugin"]);
			expect(detection.scores.cli).toBe(3);
		});

		it("a single pack beside the same tool is as it was: the earlier type wins the tie", () => {
			const detection = detectType(
				inputOf({
					paths: ["Item Giver/pack.mcmeta", "Tools/Updater/App.xaml"],
					readme:
						"# Item Giver\n\nA Minecraft data pack that gives random items.\n",
				}),
			);
			expect(detection.types).toEqual(["desktop-app"]);
		});

		it.each(["examples", "example", "samples", "templates", "tests"])(
			"packs inside a folder of %s are not the project's own",
			(folder) => {
				const detection = detectType(
					inputOf({
						paths: [
							`${folder}/a/pack.mcmeta`,
							`${folder}/b/pack.mcmeta`,
							"Tools/Updater/App.xaml",
						],
					}),
				);
				expect(detection.types).toEqual(["desktop-app"]);
				expect(detection.scores["mod-plugin"]).toBe(3);
			},
		);

		it("a data pack and its resource pack are two packs", () => {
			const detection = detectType(
				inputOf({
					paths: ["datapack/pack.mcmeta", "resourcepack/pack.mcmeta"],
				}),
			);
			expect(detection.types).toEqual(["mod-plugin"]);
			expect(detection.scores["mod-plugin"]).toBe(6);
		});
	});

	describe("a data pack with no pack.mcmeta in the repository", () => {
		// Measured on 1051 saved repositories: 27 had a data pack's files and no pack.mcmeta, 8 of them a beet config
		// (a pack built by the beet toolchain) and 3 a data folder of advancements, loot tables or functions; all untyped.
		const readme =
			"# Cleaner rivers\n\nCleaner Rivers is a Minecraft datapack that disables underwater sand and gravel disks.\n";

		it("a pack built with beet is a mod or plugin: the shape of a repository with a beet.yml, a src folder and uv", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"beet.yml",
						"beet.legacy.yml",
						"pyproject.toml",
						"uv.lock",
						"src/datapack/pack.png",
						"src/datapack/data/minecraft/worldgen/configured_feature/disk_sand.json",
					],
					files: {
						"pyproject.toml": '[project]\nname = "cleaner-rivers"\n',
					},
					readme,
				}),
			);
			expect(detection.types).toEqual(["mod-plugin"]);
			expect(detection.scores["mod-plugin"]).toBe(3);
		});

		it.each(["beet.json", "beet.yml", "beet.yaml"])(
			"%s at the top is a beet config",
			(config) => {
				expect(detectType(inputOf({ paths: [config] })).types).toEqual([
					"mod-plugin",
				]);
			},
		);

		it.each([
			"datapack/data/cape_banner_patterns/banner_pattern/cherry_blossom.json",
			"datapack/data/rmf/function/_config/help.mcfunction",
			"data/rmf/functions/load.mcfunction",
			"src/data/beet_template/function/load.mcfunction",
			"data/my_pack/advancement/root.json",
			"data/my_pack/advancements/root.json",
			"data/my_pack/loot_table/blocks/stone.json",
			"data/my_pack/worldgen/biome/plains.json",
		])(
			"a data folder of a pack is enough without a pack.mcmeta: %s",
			(path) => {
				expect(detectType(inputOf({ paths: [path] })).types).toEqual([
					"mod-plugin",
				]);
			},
		);

		it("a repository that has a pack.mcmeta scores as it did: the signal does not add to it", () => {
			const detection = detectType(
				inputOf({
					paths: [
						"pack.mcmeta",
						"beet.json",
						"data/giver/function/give.mcfunction",
					],
				}),
			);
			expect(detection.scores["mod-plugin"]).toBe(3);
		});

		it.each([
			["a beet config below the top", "docs/beet.json"],
			["a beet config named for something else", "beet.legacy.yml"],
			["a Python library for beet", "src/beet_datapack_utils/packs.py"],
			[
				"a folder of recipes of a cooking app",
				"data/italian/recipes/pasta.json",
			],
			["a folder of tags of a data project", "data/train/tags/labels.json"],
			["a data file named like a registry", "data/functions.json"],
			["a function folder outside data", "src/functions/load.mcfunction"],
			["example packs", "examples/data/demo/function/load.mcfunction"],
			["test packs", "tests/data/demo/advancement/root.json"],
			["template packs", "templates/data/demo/loot_table/stone.json"],
		])("%s is not a pack", (_name, path) => {
			expect(detectType(inputOf({ paths: [path] })).types).not.toContain(
				"mod-plugin",
			);
		});

		it("the data folder is 3 points, as a single pack.mcmeta is, against a build script's 3", () => {
			const detection = detectType(
				inputOf({
					paths: ["data/demo/function/load.mcfunction", "build.py"],
					readme:
						"# Demo\n\nA Minecraft data pack.\n\n## Build\n\n```\npython3 build.py --version 1.21\n```\n",
				}),
			);
			expect(detection.scores["mod-plugin"]).toBe(3);
			expect(detection.scores.cli).toBe(3);
		});
	});

	describe("a game in a language that runs on a computer, which no other sign typed", () => {
		// Measured on 40 recent Python game repositories (topics pygame and python-game): 20 were games, 8 were typed
		// and 11 were not, because the README's "game" is 2 points for the browser and for a download alike.
		const conway = (extra: Partial<Parameters<typeof inputOf>[0]> = {}) =>
			inputOf({
				paths: [
					"conway.py",
					"simulation.py",
					"ui.py",
					"tests/test_rules.py",
					"requirements-dev.txt",
				],
				languages: { Python: 30000 },
				readme:
					"# Conway's Game of Life\n\nA Python implementation of Conway's Game of Life built with Pygame, with zooming and panning.\n",
				...extra,
			});

		it("a Pygame game with no requirements.txt and no main.py is a game for download", () => {
			const detection = detectType(conway());
			expect(detection.types).toEqual(["game-download"]);
			expect(detection.scores["game-download"]).toBe(3);
		});

		it.each([
			[
				"a Tkinter game in Python",
				{ Python: 9000 },
				"# Tic Tac Toe\n\nThis is a simple and interactive Tic Tac Toe game implemented using Python and the Tkinter library.\n",
			],
			[
				"a text game in Python",
				{ Python: 9000 },
				"# Snake, Water, Gun\n\nPlay against the computer in a classic Snake, Water, Gun game!\n",
			],
			[
				"a LibGDX game in Java",
				{ Java: 80000 },
				"# Cuckcraft\n\nA top-down survival and exploration game inspired by Minecraft, written in Java with LibGDX.\n",
			],
			[
				"a game in Rust",
				{ Rust: 40000 },
				"# Snake\n\nA small snake game for the terminal.\n",
			],
			[
				"a game in C#",
				{ "C#": 40000 },
				"# Dungeon Run\n\nA dungeon-crawler game made for a class.\n",
			],
		])("%s is typed from its opening", (_name, languages, readme) => {
			expect(
				detectType(inputOf({ paths: ["game.py"], languages, readme })).types,
			).toEqual(["game-download"]);
		});

		it("the README's opening is where it counts: a game named later is not enough", () => {
			const detection = detectType(
				inputOf({
					paths: ["tool.py"],
					languages: { Python: 9000 },
					readme:
						"# Tool\n\nA tool that sorts files.\n\nSome people use it between rounds of their favourite game.\n",
				}),
			);
			expect(detection.types).toEqual([]);
		});

		it.each([
			["no language is known", undefined],
			["a language of the web", { JavaScript: 30000 }],
			["a language of shell scripts", { Shell: 30000 }],
		])("%s: not typed by it", (_name, languages) => {
			const detection = detectType(
				conway(languages === undefined ? { languages: {} } : { languages }),
			);
			expect(detection.types).toEqual([]);
		});

		it("a page in the repository is a sign of the web: not typed by it", () => {
			const detection = detectType(
				conway({ paths: ["conway.py", "docs/index.html"] }),
			);
			expect(detection.types).not.toContain("game-download");
		});

		it("never moves a project that another sign typed: the points are not added beside a type", () => {
			// A Fabric mod for a game: the mod's 6 points settle it, the game's 2 stay 2.
			const mod = detectType(
				inputOf({
					paths: ["fabric.mod.json"],
					languages: { Java: 50000 },
					readme: "# Example\n\nA mod that adds a boss to the game.\n",
				}),
			);
			expect(mod.types).toEqual(["mod-plugin"]);
			expect(mod.scores["game-download"]).toBe(2);
		});

		it("a game that a game library in a manifest already typed is not given another point", () => {
			const detection = detectType(
				inputOf({
					paths: ["main.py", "requirements.txt"],
					files: { "requirements.txt": "pygame==2.6.1\n" },
					languages: { Python: 30000 },
					readme: "# Pong\n\nA game of pong for two players.\n",
				}),
			);
			expect(detection.types).toEqual(["game-download"]);
			expect(detection.scores["game-download"]).toBe(3);
		});
	});

	describe("a tool for making or running games is not typed a game by its opening", () => {
		// Measured on 61 repositories that the opening's "game" typed (2026-12-17, topics game-engine, game-framework, modding
		// and ten game topics in six languages): 41 were games, 15 were not (an engine, a framework, a launcher, a tool for one
		// game) and 5 were an engine for one old game. The opening of 8 of the 15 said what it is, with an article and the
		// tool; the opening of a game says what it is made with ("built with the Ursina engine") and keeps its type.
		const typed = (
			readme: string,
			extra: Partial<Parameters<typeof inputOf>[0]> = {},
		) =>
			detectType(
				inputOf({
					paths: ["Main.java"],
					languages: { Java: 80000 },
					readme,
					...extra,
				}),
			).types;

		it.each([
			[
				"an engine",
				"# Olen Engine\n\nA lightweight 2D game engine based on Java/AWT. It features memory management.\n",
			],
			[
				"a framework for a game engine",
				"# Install\n\negriden is a framework for the Ebitengine game engine, perfect for simple puzzle games.\n",
			],
			[
				"an extension, five words after the article",
				"# FlixelGDX Video\n\nFlixelGDX Video is a simplistic, robust and cross-platform video extension for the Java game framework.\n",
			],
			[
				"a launcher",
				"# Game Launcher\n\nA lightweight game library for Windows. Add any game by picking its .exe.\n",
			],
			[
				"an engine for one game",
				"# seqengine\n\nA C++ engine for the Sequence card game, with a pybind11 binding.\n",
			],
			[
				"a playground engine",
				"# Lunaria\n\nLunaria is a Love2D Prototyping Game Engine and Lua playground for scripting game worlds.\n",
			],
			[
				"an engine that is also a game, which a person is asked about",
				"# Dungeon\n\nThis is an experimental 3D game engine and dungeon-crawler video game built from scratch.\n",
			],
		])("%s: not typed", (_name, readme) => {
			expect(typed(readme)).toEqual([]);
		});

		it.each([
			["game-engine"],
			["game-framework"],
			["gameframework"],
			["game-library"],
			["game-launcher"],
			["modding"],
			["game-server"],
			["dedicated-server"],
			["server-hosting"],
			["rcon"],
			["rust-plugin"],
			["oxide"],
			["umod"],
			["game-tools"],
			["game-overlay"],
			["save-editor"],
			["mod-manager"],
			["modpack"],
		])("a topic %s says it is a tool: not typed", (topic) => {
			expect(
				typed("# Voxelite\n\nBuild your own voxel game on the JVM.\n", {
					topics: [topic],
				}),
			).toEqual([]);
		});

		it.each([
			[
				"made with a game engine",
				"A Flappy Bird game written in Python with the Ursina game engine.",
			],
			[
				"built with an engine",
				"A 3D Counter-Strike style FPS game built with Python and Ursina Engine.",
			],
			[
				"made with a library",
				"This is a simple Tic Tac Toe game implemented using Python and the Tkinter library for the interface.",
			],
			[
				"a clone using a library",
				"A snake clone using Pygame library. Play the game with the arrow keys.",
			],
			[
				"made with a framework",
				"An air hockey arcade game built with the MonoGame framework.",
			],
			[
				"a game that is about an engine",
				"A game about the engine room of a ship.",
			],
			[
				"a game that names its engine later",
				"A top-down survival game, written in Java. Uses the LibGDX library for graphics.",
			],
		])("a game that names its tool keeps its type: %s", (_name, opening) => {
			expect(typed(`# Demo\n\n${opening}\n`)).toEqual(["game-download"]);
		});

		it.each([
			[
				"a heading that names a section",
				"# Tetris\n\nA complete implementation of the game 2048 in Java Swing.\n\n## The Move Engine\n\nSlides and merges the tiles.\n",
			],
			[
				"a sentence further on that describes what it uses",
				"# Wordle\n\nA word game for the desktop. StdDraw is a Java library for drawing the board.\n",
			],
			[
				"a dash that introduces what it is made with",
				"# Snake\n\nA snake game, made with Pygame — a library for making games.\n",
			],
			[
				"a second paragraph that describes a part",
				"# Pong\n\nA game of pong for two players.\n\nA small engine handles the physics.\n",
			],
		])(
			"a game keeps its type when the tool is not what the opening says it is: %s",
			(_name, readme) => {
				expect(typed(readme)).toEqual(["game-download"]);
			},
		);

		it("a topic of the game's own kind does not count", () => {
			expect(
				typed("# Snake\n\nA small snake game for the terminal.\n", {
					topics: ["game", "gamedev", "java-game", "pygame"],
				}),
			).toEqual(["game-download"]);
		});
	});

	describe("a Java desktop program with a website is both kinds", () => {
		// The shape of `biblelamp/WinGit` (hand-made text): a Swing client with an MSI, a Store listing and a website.
		const readme =
			"# WinGit\n\nA desktop Git client written in Java (Swing).\n\n## Install\n\nDownload the MSI installer or get it from the Microsoft Store.\n";

		it("by its README, with a site page in the repository and a website as the Playable URL", () => {
			const detection = detectType(
				inputOf({
					readme,
					paths: ["docs/index.html"],
					playable: "https://wgit.example.com/",
				}),
			);
			expect(detection.types).toEqual(["desktop-app", "web-app"]);
			expect(detection.signals.map(({ why }) => why)).toEqual(
				expect.arrayContaining([
					"the README calls it a desktop client, program, tool, editor or player",
					"the README names a Java desktop toolkit",
					"the README names a Windows installer or the Microsoft Store",
				]),
			);
		});

		it("with no website, or only a link to one, it is a desktop app", () => {
			expect(detectType(inputOf({ readme })).types).toEqual(["desktop-app"]);
			expect(
				detectType(inputOf({ readme, playable: "https://wgit.example.com/" }))
					.types,
			).toEqual(["desktop-app"]);
		});

		it.each([
			"a desktop Git client",
			"a desktop music player",
			"a desktop-class editor",
			"works on desktop and mobile",
			"a desktop and mobile client",
		])("one README phrase alone is not enough: %s", (phrase) => {
			expect(
				detectType(inputOf({ readme: `# X\n\n${phrase}.` })).types,
			).toEqual([]);
		});

		it("the phrase, a named toolkit and an installer each add to the score", () => {
			const score = (text: string) =>
				detectType(inputOf({ readme: text })).scores["desktop-app"] ?? 0;
			expect(score("A desktop Git client.")).toBe(2);
			expect(score("A desktop Git client in JavaFX.")).toBe(4);
			expect(
				score("A desktop Git client in JavaFX. Get the MSI installer."),
			).toBe(6);
		});

		it.each([
			["JavaFX in a Maven build", "pom.xml", "<groupId>org.openjfx</groupId>"],
			[
				"JavaFX controls in a Gradle build",
				"build.gradle",
				'implementation "org.openjfx:javafx-controls:21"',
			],
			[
				"jpackage in a Gradle Kotlin build",
				"build.gradle.kts",
				'id("org.beryx.jlink")\ntasks.jpackage { }',
			],
			[
				"SWT in a Maven build",
				"pom.xml",
				"<artifactId>org.eclipse.swt.win32.win32.x86_64</artifactId>",
			],
		])("%s makes a desktop app", (_name, path, text) => {
			expect(
				detectType(inputOf({ paths: [path], files: { [path]: text } })).types,
			).toEqual(["desktop-app"]);
		});

		it("a Spring Boot web app is still a web app, not a desktop app", () => {
			const detection = detectType(
				inputOf({
					paths: ["pom.xml"],
					files: {
						"pom.xml":
							"<artifactId>spring-boot-starter-web</artifactId><packaging>jar</packaging>",
					},
					readme:
						"# Shop\n\nA web shop. Download the installer is not a thing.",
				}),
			);
			expect(detection.types).toEqual(["web-app"]);
		});
	});

	describe("a program its README hands out as a download from its own releases", () => {
		// The shapes of `dotbinKing/vast-ether` (a README and documents, a Tauri app) and `0xdps/default-tamer` (a Swift Mac app): hand-made text.
		const download = (file: string, repo = "o/r", at = "download/v1.0.0") =>
			`# Notes\n\nA small notes program.\n\n## Download\n\n[Get it](https://github.com/${repo}/releases/${at}/${file})\n`;
		const desktopOnly = (readme: string, extra: Project = {}) =>
			detectType(inputOf({ readme, ...extra }));

		it.each([
			["an installer", "Notes-Setup.exe"],
			["an MSI", "Notes.msi"],
			["a disk image", "Notes-1.0.dmg"],
			["a macOS package", "Notes.pkg"],
			["an AppImage", "Notes.AppImage"],
		])(
			"%s makes a desktop app even when the repository holds no code",
			(_name, file) => {
				const detection = desktopOnly(download(file));
				expect(detection.types).toEqual(["desktop-app"]);
				expect(detection.scores["desktop-app"]).toBe(3);
				expect(detection.signals.map(({ why }) => why)).toEqual([
					"the README links an installer or app build of the project's own releases",
				]);
			},
		);

		it("a link to the latest release's file counts too", () => {
			expect(
				desktopOnly(download("Notes.dmg", "o/r", "latest/download")).types,
			).toEqual(["desktop-app"]);
		});

		it("a Swift program with its disk image is a desktop app, not an untyped project", () => {
			const detection = desktopOnly(download("Notes-1.0.dmg"), {
				paths: ["Notes/AppDelegate.swift", "Notes/Info.plist"],
				languages: { Swift: 100 },
			});
			expect(detection.types).toEqual(["desktop-app"]);
		});

		it.each([
			[
				"another project's release",
				download("ffmpeg.exe", "BtbN/FFmpeg-Builds", "download/latest"),
			],
			[
				"the releases page",
				"# Notes\n\nA small notes program. [Releases](https://github.com/o/r/releases)\n",
			],
			["an archive", download("Notes-linux-x64.tar.gz")],
			["a zip", download("Notes-windows.zip")],
		])("%s is no sign", (_name, readme) => {
			expect(desktopOnly(readme).types).toEqual([]);
		});

		it("an installer named in plain text, with no link, is no sign", () => {
			expect(
				desktopOnly("# Notes\n\nA notes program. Get Notes-Setup.exe.\n").types,
			).toEqual([]);
		});

		it("a command line tool that links its Windows build stays a command line tool", () => {
			const detection = desktopOnly(download("notes-windows-amd64.exe"), {
				paths: ["package.json"],
				files: { "package.json": packageJson({ bin: { notes: "cli.js" } }) },
			});
			expect(detection.types).toEqual(["cli"]);
		});

		it("without the repository's name there is nothing to compare the link with", () => {
			const readme = download("Notes-Setup.exe");
			expect(
				detectType({
					playable: classifyUrl(""),
					readmeText: readme,
					readme: summariseReadme(readme),
				}).types,
			).toEqual([]);
		});
	});

	describe("an Xcode project whose README presents a Mac program and names no phone platform", () => {
		// The shapes of real Mac apps that were read as phone apps (`ximatai/MixGlide`, `oozoofrog/aistats`, `ai-da-tech/ai-studio`): hand-made text.
		const xcode = {
			paths: ["Notes.xcodeproj", "Notes/AppDelegate.swift"],
			languages: { Swift: 100 },
		};
		const mac = (readme: string, project: Project = xcode) =>
			detectType(inputOf({ readme, ...project }));

		it("an Xcode project alone is still a phone app", () => {
			expect(mac("# Notes\n\nA small notes program.\n").types).toEqual([
				"mobile-app",
			]);
		});

		it.each([
			["a menu bar app", "# Notes\n\nA menu bar app for quick notes.\n"],
			["a menu-bar utility", "# Notes\n\nA menu-bar utility for notes.\n"],
			["a native macOS app", "# Notes\n\nA native macOS app for notes.\n"],
			["a Mac app", "# Notes\n\nA fast Mac app for notes.\n"],
		])("%s is a desktop app, not a phone app", (_name, readme) => {
			const detection = mac(readme);
			expect(detection.types).toEqual(["desktop-app"]);
			expect(detection.signals.map(({ why }) => why)).toEqual(
				expect.arrayContaining([
					"the README presents a Mac program and names no phone platform",
					"mostly Swift code, and the README presents itself as a Mac program and names no phone platform",
				]),
			);
		});

		// "For macOS", a disk image and notarisation are said of a command line tool too: they take the phone app away (an Xcode project argued for it) and give the desktop app nothing.
		it.each([
			["a download for macOS", "# Notes\n\nDownload for macOS 14 or later.\n"],
			["a disk image", "# Notes\n\nGet the signed DMG from Releases.\n"],
			["notarisation", "# Notes\n\nThe build is notarized by Apple.\n"],
			[
				"Gatekeeper",
				"# Notes\n\nOn first launch, Gatekeeper asks you to confirm.\n",
			],
			[
				"a Mac, said without the app",
				"# Notes\n\nA notes program for a Mac.\n",
			],
			["a native macOS program", "# Notes\n\nA native macOS notes program.\n"],
			["the Mac App Store", "# Notes\n\nGet it on the Mac App Store.\n"],
		])("%s is no phone app, and no desktop app either", (_name, readme) => {
			const detection = mac(readme);
			expect(detection.types).toEqual([]);
			expect(detection.signals.map(({ why }) => why)).toContain(
				"the README presents a Mac program and names no phone platform",
			);
		});

		it.each([
			[
				"iOS",
				"# Notes\n\nA notes app for iOS and a menu bar app for the Mac.\n",
			],
			["an iPhone", "# Notes\n\nA notes program for the iPhone and the Mac.\n"],
			[
				"an iPad",
				"# Notes\n\nA native macOS notes program with an iPad twin.\n",
			],
			["TestFlight", "# Notes\n\nA Mac app. Join the TestFlight beta.\n"],
			[
				"Android",
				"# Notes\n\nA notes program for macOS, Windows and Android.\n",
			],
		])("a README that also names %s keeps the phone app", (_name, readme) => {
			expect(mac(readme).types).toEqual(["mobile-app"]);
		});

		it.each([
			[
				"no platform at all",
				"# Notes\n\nA notes program with a lovely interface.\n",
			],
			[
				"only a macOS version it needs (a Swift library says it too)",
				"# Notes\n\nA notes library. It needs macOS 15 or later.\n",
			],
		])("a README with %s keeps the phone app", (_name, readme) => {
			expect(mac(readme).types).toEqual(["mobile-app"]);
		});

		it("the same words in a project that is not mostly Swift make no desktop app", () => {
			const detection = mac("# Notes\n\nA menu bar app for quick notes.\n", {
				paths: ["index.js"],
				languages: { JavaScript: 100 },
			});
			expect(detection.types).not.toContain("desktop-app");
		});

		it("a web project that says 'menu bar' and 'for macOS' is no Mac program", () => {
			const detection = mac(
				"# Kit\n\nA menu bar component. Binaries are built for macOS too.\n",
				{ paths: ["index.html"], languages: { TypeScript: 100 } },
			);
			expect(detection.types).toEqual(["web-app"]);
		});

		it("a Swift Mac program with no Xcode project, as a Swift package, is a desktop app too", () => {
			const detection = mac("# Notes\n\nA menu bar app for quick notes.\n", {
				paths: ["Package.swift", "Sources/Notes/main.swift"],
				languages: { Swift: 100 },
			});
			expect(detection.types).toEqual(["desktop-app"]);
		});
	});

	describe("a Swift program's own website is not the program", () => {
		// Hand-made in the shape of real Mac apps whose repository holds a marketing site made with
		// Next.js or Astro in `site/` or `website/`: the web framework used to make them a web app.
		const withSite = (folder: string, project: Project = {}) =>
			detectType(
				inputOf({
					paths: [
						"Package.swift",
						"Sources/Notes/main.swift",
						`${folder}/package.json`,
					],
					files: {
						[`${folder}/package.json`]: packageJson({
							dependencies: { next: "15.0.0" },
						}),
					},
					languages: { Swift: 100 },
					...project,
				}),
			);

		it.each(["site", "website", "Website", "www", "landing", "web"])(
			"a Next.js site in %s/ does not make a Swift project a web app",
			(folder) => {
				expect(withSite(folder).types).not.toContain("web-app");
			},
		);

		it("leaves the Mac program the README describes as a desktop app", () => {
			const detection = withSite("site", {
				readme: "# Notes\n\nA menu bar app for quick notes.\n",
			});
			expect(detection.types).toEqual(["desktop-app"]);
		});

		it("is no help to a project that is not mostly Swift: its site folder may be its own front end", () => {
			const detection = detectType(
				inputOf({
					paths: ["site/package.json"],
					files: {
						"site/package.json": packageJson({
							dependencies: { next: "15.0.0" },
						}),
					},
					languages: { TypeScript: 100 },
				}),
			);
			expect(detection.types).toEqual(["web-app"]);
		});

		it("does not take away a web framework of the repository's own package.json", () => {
			const detection = withSite("site", {
				paths: ["Package.swift", "package.json", "site/package.json"],
				files: {
					"package.json": packageJson({ devDependencies: { vite: "1.0.0" } }),
					"site/package.json": packageJson({
						dependencies: { next: "15.0.0" },
					}),
				},
			});
			expect(detection.types).toContain("web-app");
		});

		it("only a website folder at the top of the repository counts, not a package deeper down", () => {
			const detection = withSite("Sources/web");
			expect(detection.types).toContain("web-app");
		});
	});

	describe("a package name is looked for in the manifests of its own ecosystem", () => {
		// Hand-made manifests in the shapes of real Swift, Rust, C# and C++ projects: found by running
		// the detection on Mac apps, whose `Package.swift` said "next" and "three" in a comment.
		const whys = (project: Project): string[] =>
			detectType(inputOf(project)).signals.map(({ why }) => why);

		it.each([
			[
				"a Package.swift",
				"Package.swift",
				'// the next release\n// three targets\nlet package = Package(name: "X")',
			],
			[
				"a Cargo.toml",
				"Cargo.toml",
				'description = "a tool with three modes, and the next one soon"',
			],
			["a .csproj", "App.csproj", "<!-- next step: three projects -->"],
			[
				"a CMakeLists.txt",
				"CMakeLists.txt",
				"# next, three more targets\nadd_executable(x main.cpp)",
			],
			[
				"a pubspec.yaml",
				"pubspec.yaml",
				"description: Next steps in three parts.",
			],
		])(
			"the words next and three in %s are no web framework and no game library",
			(_name, path, text) => {
				const found = whys({ paths: [path], files: { [path]: text } });
				expect(found).not.toContain("a web framework in the dependencies");
				expect(found).not.toContain(
					"a browser game library in the dependencies",
				);
			},
		);

		it("the names of a sound list called manifest.json are no command line library", () => {
			const found = whys({
				paths: ["resources/sounds/manifest.json"],
				files: {
					"resources/sounds/manifest.json":
						'{"sounds": ["click", "meow", "three"]}',
				},
			});
			expect(found).not.toContain("a command-line library in the dependencies");
			expect(found).not.toContain("a browser game library in the dependencies");
		});

		it.each([
			["next", "web-app", "a web framework in the dependencies"],
			["three", "game-web", "a browser game library in the dependencies"],
			["electron", "desktop-app", "a desktop framework in the dependencies"],
			["react-native", "mobile-app", "a mobile framework in the dependencies"],
			["commander", "cli", "a command-line library in the dependencies"],
			["discord.js", "bot", "a Discord or Slack library in the dependencies"],
			[
				"@types/vscode",
				"mod-plugin",
				"an editor or game plugin API in the dependencies",
			],
		])("%s in a package.json still counts", (name, type, why) => {
			const detection = detectType(
				inputOf({
					paths: ["package.json"],
					files: {
						"package.json": packageJson({ dependencies: { [name]: "1.0.0" } }),
					},
				}),
			);
			expect(detection.signals).toContainEqual(
				expect.objectContaining({ type, why }),
			);
		});

		it("a monorepo's package.json in a folder counts, in any of its dependency groups", () => {
			const text = packageJson({ devDependencies: { vite: "1.0.0" } });
			expect(
				whys({
					paths: ["web/package.json"],
					files: { "web/package.json": text },
				}),
			).toContain("a web framework in the dependencies");
		});

		it.each([
			[
				"flask",
				"requirements.txt",
				"flask==3.0\n",
				"a web framework in the dependencies",
			],
			[
				"rails",
				"Gemfile",
				'gem "rails"\n',
				"a web framework in the dependencies",
			],
			[
				"pyqt6",
				"requirements.txt",
				"PyQt6\n",
				"a desktop framework in the dependencies",
			],
			[
				"click",
				"requirements.txt",
				"click>=8\n",
				"a command-line library in the dependencies",
			],
			[
				"cobra",
				"go.mod",
				"require github.com/spf13/cobra v1.8.0\n",
				"a command-line library in the dependencies",
			],
			[
				"discord.py",
				"requirements.txt",
				"discord.py==2.3\n",
				"a Discord or Slack library in the dependencies",
			],
			[
				"serenity",
				"Cargo.toml",
				'serenity = "0.12"\n',
				"a Discord or Slack library in the dependencies",
			],
		])("%s in %s still counts", (_name, path, text, why) => {
			expect(whys({ paths: [path], files: { [path]: text } })).toContain(why);
		});

		it("a Python manifest does not name an npm package", () => {
			const found = whys({
				paths: ["requirements.txt"],
				files: { "requirements.txt": "# next: three more\nrequests\n" },
			});
			expect(found).not.toContain("a web framework in the dependencies");
		});
	});

	describe("libraries of Elixir, Haskell and Scala", () => {
		it("a mix.exs that declares a Hex package", () => {
			const text =
				'def project do\n  [app: :auth_plug, package: package(), deps: deps()]\nend\n\ndefp package do\n  [licenses: ["GPL-2.0"]]\nend';
			expect(
				detectType(inputOf({ paths: ["mix.exs"], files: { "mix.exs": text } }))
					.types,
			).toEqual(["library"]);
		});

		it("a library with a demo on a hosted site is a library", () => {
			const text = "[app: :auth_plug, package: package()]";
			expect(
				detectType(
					inputOf({
						paths: ["mix.exs"],
						files: { "mix.exs": text },
						playable: "https://auth-plug.fly.dev/",
					}),
				).types,
			).toEqual(["library"]);
		});

		it("a Phoenix app is not a library, with or without a package section", () => {
			const phoenix = '[{:phoenix, "~> 1.7"}]';
			const withPackage = `[package: package(), deps: [{:phoenix, "~> 1.7"}]]`;
			for (const text of [phoenix, withPackage]) {
				expect(
					detectType(
						inputOf({ paths: ["mix.exs"], files: { "mix.exs": text } }),
					).types,
				).toEqual(["web-app"]);
			}
		});

		it("a cabal file with a library stanza is a library", () => {
			const text =
				"name: foo\nversion: 0.1\n\nlibrary\n  exposed-modules: Foo\n  build-depends: base\n";
			expect(
				detectType(
					inputOf({ paths: ["foo.cabal"], files: { "foo.cabal": text } }),
				).types,
			).toEqual(["library"]);
		});

		it("a cabal file with a library and an executable is an application's", () => {
			const text =
				"name: foo\n\nlibrary\n  exposed-modules: Foo\n\nexecutable foo-exe\n  main-is: Main.hs\n";
			expect(
				detectType(
					inputOf({ paths: ["foo.cabal"], files: { "foo.cabal": text } }),
				).types,
			).toEqual([]);
		});

		it("an hpack package.yaml: a library alone is one, with executables it is not", () => {
			const library = "name: foo\nlibrary:\n  source-dirs: src\n";
			const both = `${library}executables:\n  foo-exe:\n    main: Main.hs\n`;
			expect(
				detectType(
					inputOf({
						paths: ["package.yaml"],
						files: { "package.yaml": library },
					}),
				).types,
			).toEqual(["library"]);
			expect(
				detectType(
					inputOf({ paths: ["package.yaml"], files: { "package.yaml": both } }),
				).types,
			).toEqual([]);
		});

		it.each([
			["publishTo", 'publishTo := Some("releases" at "https://oss.example/")'],
			["publishMavenStyle", "publishMavenStyle := true"],
			["Sonatype", 'sonatypeProfileName := "org.example"'],
		])("a build.sbt with %s is a library", (_name, text) => {
			expect(
				detectType(
					inputOf({ paths: ["build.sbt"], files: { "build.sbt": text } }),
				).types,
			).toEqual(["library"]);
		});

		it("a build.sbt that skips publishing is not one", () => {
			expect(
				detectType(
					inputOf({
						paths: ["build.sbt"],
						files: { "build.sbt": 'publish / skip := true\nname := "app"' },
					}),
				).types,
			).toEqual([]);
		});
	});

	// Every manifest text here is hand-made (synthetic).
	describe("web apps of Haskell, Scala and Clojure", () => {
		it.each([
			["servant-server", "foo.cabal", "build-depends: base, servant-server"],
			["yesod", "foo.cabal", "build-depends: base, yesod-core, yesod-static"],
			["scotty", "foo.cabal", "build-depends: base, scotty, text"],
			["spock", "foo.cabal", "build-depends: base, Spock"],
			["snap", "foo.cabal", "build-depends: base, snap-core, snap-server"],
			["ihp", "foo.cabal", "build-depends: base, ihp"],
			[
				"an hpack dependency",
				"package.yaml",
				"dependencies:\n- base\n- scotty",
			],
			["PlayScala", "build.sbt", "enablePlugins(PlayScala)"],
			[
				"PlayJava",
				"build.sbt",
				'lazy val root = (project in file(".")).enablePlugins(PlayJava)',
			],
			[
				"http4s-ember-server",
				"build.sbt",
				'libraryDependencies += "org.http4s" %% "http4s-ember-server" % "0.23.30"',
			],
			[
				"http4s-dsl",
				"build.sbt",
				'libraryDependencies += "org.http4s" %% "http4s-dsl" % "0.23.30"',
			],
			[
				"akka-http",
				"build.sbt",
				'libraryDependencies += "com.typesafe.akka" %% "akka-http" % "10.5.3"',
			],
			[
				"pekko-http",
				"build.sbt",
				'libraryDependencies += "org.apache.pekko" %% "pekko-http" % "1.1.0"',
			],
			[
				"zio-http",
				"build.sbt",
				'libraryDependencies += "dev.zio" %% "zio-http" % "3.0.0"',
			],
			[
				"ring in deps.edn",
				"deps.edn",
				'{:deps {ring/ring-core {:mvn/version "1.12.2"}}}',
			],
			[
				"compojure",
				"project.clj",
				'(defproject app "0.1" :dependencies [[compojure "1.7.1"]])',
			],
			["reitit", "deps.edn", '{:deps {metosin/reitit {:mvn/version "0.7.2"}}}'],
			[
				"pedestal",
				"deps.edn",
				'{:deps {io.pedestal/pedestal.service {:mvn/version "0.7.0"}}}',
			],
			[
				"http-kit",
				"deps.edn",
				'{:deps {http-kit/http-kit {:mvn/version "2.8.0"}}}',
			],
			[
				"a ClojureScript browser build",
				"shadow-cljs.edn",
				"{:builds {:app {:target :browser :modules {:main {:init-fn app.core/init}}}}}",
			],
			[
				"ring in project.clj",
				"project.clj",
				'(defproject app "0.1" :dependencies [[ring "1.12.2"]])',
			],
			[
				"lein-ring",
				"project.clj",
				'(defproject app "0.1" :plugins [[lein-ring "0.12.6"]])',
			],
		])("%s makes a web app", (_name, path, text) => {
			expect(
				detectType(inputOf({ paths: [path], files: { [path]: text } })).types,
			).toEqual(["web-app"]);
		});

		it("a Haskell library and executable that serves pages is a web app, not nothing", () => {
			const text =
				"name: foo\n\nlibrary\n  build-depends: base, servant-server\n\nexecutable foo-exe\n  main-is: Main.hs\n";
			expect(
				detectType(
					inputOf({ paths: ["foo.cabal"], files: { "foo.cabal": text } }),
				).types,
			).toEqual(["web-app"]);
		});

		it.each([
			[
				"a Haskell client library",
				"foo.cabal",
				"library\n  exposed-modules: Foo\n  build-depends: base, servant-client",
			],
			[
				"a project named after a framework's example",
				"foo.cabal",
				"name: scotty-demo-notes\nlibrary\n  build-depends: base",
			],
			[
				"a Scala library that depends on the http4s client",
				"build.sbt",
				'publishTo := Some("r" at "https://oss.example/")\nlibraryDependencies += "org.http4s" %% "http4s-client" % "0.23.30"',
			],
			[
				"a Clojure library that is not a server",
				"deps.edn",
				'{:deps {org.clojure/clojure {:mvn/version "1.12.0"} string-utils/strings {:mvn/version "1"}}}',
			],
		])("%s is a library or nothing, not a web app", (_name, path, text) => {
			expect(
				detectType(inputOf({ paths: [path], files: { [path]: text } })).types,
			).not.toContain("web-app");
		});

		it("a Scala library with a client is still a library", () => {
			const text =
				'publishTo := Some("r" at "https://oss.example/")\nlibraryDependencies += "org.http4s" %% "http4s-client" % "0.23.30"';
			expect(
				detectType(
					inputOf({ paths: ["build.sbt"], files: { "build.sbt": text } }),
				).types,
			).toEqual(["library"]);
		});
	});

	it("counts a language only when it is a real share of the code", () => {
		const few = detectType(
			inputOf({ paths: ["a.txt"], languages: { Kotlin: 100, Python: 10000 } }),
		);
		expect(few.scores["mobile-app"]).toBeUndefined();
		const many = detectType(
			inputOf({ paths: ["a.txt"], languages: { Kotlin: 9000, Python: 100 } }),
		);
		expect(many.scores["mobile-app"]).toBe(1);
	});
});

describe("a README that mentions self-hosting", () => {
	const client: Project = {
		paths: ["go.mod", "main.go", "cmd/root.go", "cmd/issue.go"],
		files: {
			"go.mod":
				"module example.org/fgj\n\ngo 1.23\n\nrequire github.com/spf13/cobra v1.8.0\n",
		},
		readme:
			"# fgj\n\nA command line client for Forgejo.\n\n## Features\n\n- Works with codeberg.org\n- Self-hosted Forgejo instances\n\n## Usage\n\n```sh\nfgj issue list --repo owner/name\n```\n",
	};
	const server: Project = {
		paths: ["package.json", "src/server.js", "Dockerfile"],
		files: {
			"package.json": packageJson({ dependencies: { express: "^4" } }),
		},
	};

	it("does not make a command line client for a self-hosted server a second kind of project", () => {
		const detection = detectType(inputOf(client));
		expect(detection.types).toEqual(["cli"]);
		expect(detection.scores["self-hosted"]).toBe(3);
	});

	it("still types a project self-hosted when the README is the only sign, and nothing else scores", () => {
		expect(
			detectType(
				inputOf({
					paths: ["main.go"],
					readme: "# Notes\n\nRuns on your own server.\n",
				}),
			).types,
		).toEqual(["self-hosted"]);
	});

	it("keeps a service that says in its opening that it is self-hosted beside the kind of app it is", () => {
		const detection = detectType(
			inputOf({
				...server,
				readme:
					"# Notes\n\nA self-hosted notes app for your family.\n\n## Install\n\n```sh\nnpm start\n```\n",
			}),
		);
		expect(detection.types).toContain("self-hosted");
		expect(detection.scores["self-hosted"]).toBe(5);
	});

	it("reads a heading about self-hosting the same way", () => {
		const detection = detectType(
			inputOf({
				...server,
				readme:
					"# Notes\n\nTake notes with your family.\n\n## Self-hosting\n\nSelf-host it with the container.\n",
			}),
		);
		expect(detection.types).toContain("self-hosted");
	});

	it("gives the phrase 3 points anywhere in the README and 2 more in the title, the opening or a heading", () => {
		const score = (readme: string) =>
			detectType(inputOf({ paths: ["main.go"], readme })).scores["self-hosted"];
		expect(score("# Notes\n\nA tool.\n\n- also self-hosted\n")).toBe(3);
		expect(score("# Notes\n\nA self-hosted tool.\n")).toBe(5);
		expect(
			score("# Notes\n\nA tool.\n\n## Self-hosting\n\nSelf-host it.\n"),
		).toBe(5);
	});

	it("does not take a section called Self-hosting, or the word in running text, as a sign: a web app that documents running it yourself is not self-hosted software", () => {
		const webApp: Project = { ...server, readme: "" };
		expect(
			detectType(
				inputOf({
					...webApp,
					readme: "# Notes\n\nA notes app.\n\n## Self-hosting\n\nRun it.\n",
				}),
			).scores["self-hosted"],
		).toBe(2);
		expect(
			detectType(
				inputOf({
					...webApp,
					readme:
						"# Notes\n\nA notes app.\n\n## Why\n\nGood for self-hosting.\n",
				}),
			).scores["self-hosted"],
		).toBeUndefined();
		expect(
			detectType(
				inputOf({
					...webApp,
					readme: "# Notes\n\nA notes app.\n\n## Self-hosting\n\nRun it.\n",
				}),
			).types,
		).not.toContain("self-hosted");
	});
});
