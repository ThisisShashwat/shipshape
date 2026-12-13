import { parse as parseToml } from "smol-toml";
import type { FileTexts, TreeFacts } from "../model/github.ts";

/** The commands one manifest declares, and the file that says so. */
export type DeclaredCommands = { source: string; commands: string[] };

type Table = Record<string, unknown>;

const isTable = (value: unknown): value is Table =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const keysOf = (value: unknown): string[] =>
	isTable(value) ? Object.keys(value) : [];

function tomlOf(text: string): Table {
	try {
		return parseToml(text);
	} catch {
		return {};
	}
}

/** `bin` in `package.json`: the keys of an object, or the package's own name when it is a path. */
export function packageJsonCommands(text: string): string[] {
	try {
		const json = JSON.parse(text) as Table;
		if (typeof json.bin === "string" && json.bin.trim() !== "") {
			const name = typeof json.name === "string" ? json.name : "";
			return name === "" ? [] : [name.slice(name.lastIndexOf("/") + 1)];
		}
		return keysOf(json.bin);
	} catch {
		return [];
	}
}

/** `[project.scripts]` and `[project.gui-scripts]` (PEP 621), and Poetry's `[tool.poetry.scripts]`. */
export function pyprojectCommands(text: string): string[] {
	const toml = tomlOf(text);
	const project = isTable(toml.project) ? toml.project : {};
	const tool = isTable(toml.tool) ? toml.tool : {};
	const poetry = isTable(tool.poetry) ? tool.poetry : {};
	return [
		...keysOf(project.scripts),
		...keysOf(project["gui-scripts"]),
		...keysOf(poetry.scripts),
	];
}

/** `console_scripts` under `[options.entry_points]` in `setup.cfg`: the indented `name = module:function` lines. */
export function setupCfgCommands(text: string): string[] {
	const block =
		/console_scripts\s*=[ \t]*\r?\n((?:[ \t]+\S[^\r\n]*\r?\n?)+)/.exec(text);
	const inline = /console_scripts\s*=[ \t]*(\S[^\r\n]*)/.exec(text);
	const lines = block?.[1]?.split(/\r?\n/) ?? (inline?.[1] ? [inline[1]] : []);
	return lines.flatMap((line) => {
		const name = /^\s*([^\s=]+)\s*=/.exec(line)?.[1];
		return name ? [name] : [];
	});
}

/** `entry_points={"console_scripts": ["name = module:function"]}` in `setup.py`, found by its text. */
export function setupPyCommands(text: string): string[] {
	const list = /console_scripts['"]?\s*[:=]\s*\[([^\]]*)\]/s.exec(text)?.[1];
	if (list === undefined) return [];
	return [...list.matchAll(/['"]\s*([^'"=\s]+)\s*=/g)].flatMap((match) =>
		match[1] ? [match[1]] : [],
	);
}

const directoryOf = (path: string): string =>
	path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";

/**
 * `[[bin]]` in `Cargo.toml`, or the package's own name when the folder has a `src/main.rs`; the
 * files of `src/bin/` are commands too. The tree tells which of those files exist.
 */
export function cargoCommands(
	text: string,
	manifestPath: string,
	paths: readonly string[],
): string[] {
	const toml = tomlOf(text);
	const declared = Array.isArray(toml.bin)
		? toml.bin.flatMap((entry) =>
				isTable(entry) && typeof entry.name === "string" ? [entry.name] : [],
			)
		: [];
	const folder = directoryOf(manifestPath);
	const own = isTable(toml.package) ? toml.package.name : undefined;
	const main =
		typeof own === "string" && paths.includes(`${folder}src/main.rs`)
			? [own]
			: [];
	const binFiles = namesUnder(paths, `${folder}src/bin/`, ".rs");
	return [...new Set([...declared, ...main, ...binFiles])];
}

/** The names of the files directly under a folder that end with a suffix, without it. */
const namesUnder = (
	paths: readonly string[],
	folder: string,
	suffix: string,
): string[] =>
	paths.flatMap((path) => {
		const rest = path.slice(folder.length);
		return path.startsWith(folder) &&
			rest.endsWith(suffix) &&
			!rest.includes("/") &&
			rest.length > suffix.length
			? [rest.slice(0, -suffix.length)]
			: [];
	});

/** The names of the folders directly under a folder that hold a file of a given name. */
const foldersWith = (
	paths: readonly string[],
	folder: string,
	file: string,
): string[] =>
	paths.flatMap((path) => {
		if (!path.startsWith(folder) || !path.endsWith(`/${file}`)) return [];
		const middle = path.slice(folder.length, -`/${file}`.length);
		return middle !== "" && !middle.includes("/") ? [middle] : [];
	});

/**
 * The commands of a Go module: a `main.go` next to `go.mod` is a program named for the module, and
 * each `cmd/<name>/main.go` is a program of that name. `package main` is not read, so this is the
 * file the language's convention names, not a proof.
 */
export function goCommands(
	moduleText: string,
	manifestPath: string,
	paths: readonly string[],
): string[] {
	const folder = directoryOf(manifestPath);
	const module = /^\s*module\s+(\S+)/m.exec(moduleText)?.[1] ?? "";
	const own = module.slice(module.lastIndexOf("/") + 1);
	const root = paths.includes(`${folder}main.go`) && own !== "" ? [own] : [];
	const cmd = foldersWith(paths, `${folder}cmd/`, "main.go");
	return [...new Set([...root, ...cmd])];
}

const baseOf = (path: string): string =>
	path.slice(path.lastIndexOf("/") + 1).toLowerCase();

/** The manifests that make a project a package with commands to declare: the ones `commandsOf` reads. */
const packageManifests = [
	"package.json",
	"pyproject.toml",
	"setup.cfg",
	"setup.py",
	"cargo.toml",
	"go.mod",
];

/** A `package.json` with `"private": true` is release tooling or a workspace root: nobody installs it. */
function isPrivatePackage(text: string): boolean {
	try {
		return (JSON.parse(text) as Table).private === true;
	} catch {
		return false;
	}
}

/**
 * Does any of the files read declare a package? A build file (`CMakeLists.txt`, a `Makefile`) does
 * not, and neither does a private `package.json`: a program built from source has no package
 * to put a command in. A file that could not be read counts by its name, since its text is not known.
 */
export function hasPackageManifest(files: FileTexts): boolean {
	return Object.entries(files).some(([path, file]) => {
		const base = baseOf(path);
		if (!packageManifests.includes(base)) return false;
		return !(base === "package.json" && file.ok && isPrivatePackage(file.text));
	});
}

function commandsOf(
	path: string,
	text: string,
	paths: readonly string[],
): string[] {
	const base = baseOf(path);
	if (base === "package.json") return packageJsonCommands(text);
	if (base === "pyproject.toml") return pyprojectCommands(text);
	if (base === "setup.cfg") return setupCfgCommands(text);
	if (base === "setup.py") return setupPyCommands(text);
	if (base === "cargo.toml") return cargoCommands(text, path, paths);
	if (base === "go.mod") return goCommands(text, path, paths);
	return [];
}

/**
 * The commands the manifests among the files read declare, one entry for each manifest that
 * declares any. The tree is used only to tell whether a Rust or Go program's files are there.
 */
export function declaredCommands(
	files: FileTexts,
	tree: TreeFacts | undefined,
): DeclaredCommands[] {
	const paths = (tree?.entries ?? []).map((entry) => entry.path);
	return Object.entries(files).flatMap(([path, file]) => {
		if (!file.ok) return [];
		const commands = commandsOf(path, file.text, paths);
		return commands.length > 0 ? [{ source: path, commands }] : [];
	});
}
