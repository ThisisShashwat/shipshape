import { parse as parseToml } from "smol-toml";
import type { FileTexts, TreeFacts } from "../model/github.ts";
import { withoutComments } from "./source-text.ts";

/** The most files read to learn a library's public names. */
export const mostEntryFiles = 3;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
	typeof value === "object" && value !== null && !Array.isArray(value);

// Which files to read

/** The string values inside a package.json `exports` field, depth first, skipping `./package.json`. */
function exportTargets(value: unknown, depth = 0): string[] {
	if (typeof value === "string") return [value];
	if (!isObject(value) || depth > 4) return [];
	return Object.entries(value).flatMap(([key, inner]) =>
		key === "./package.json" ? [] : exportTargets(inner, depth + 1),
	);
}

function packageJsonEntries(text: string): string[] {
	try {
		const json = JSON.parse(text) as Json;
		const fields = [
			json.source,
			json.module,
			json.main,
			json.types,
			json.typings,
		];
		return [
			...fields.filter((v) => typeof v === "string"),
			...exportTargets(json.exports),
		]
			.map((path) => path.replace(/^\.\//, ""))
			.filter((path) => /\.(?:[cm]?[jt]sx?)$/.test(path));
	} catch {
		return [];
	}
}

const builtFolders = ["dist/", "lib/", "build/", "out/", "esm/", "cjs/"];
const sourceExtensions = ["ts", "tsx", "js", "jsx", "mjs", "mts"];

/** The source file a built path (`dist/index.js`, `dist/index.d.ts`) was made from, when the repository has it. */
function sourceOf(
	path: string,
	known: ReadonlySet<string>,
): string | undefined {
	const folder = builtFolders.find((candidate) => path.startsWith(candidate));
	if (folder === undefined) return undefined;
	const stem = path.slice(folder.length).replace(/(?:\.d)?\.[cm]?[jt]sx?$/, "");
	for (const extension of sourceExtensions) {
		const found = `src/${stem}.${extension}`;
		if (known.has(found)) return found;
	}
	return undefined;
}

const conventional = [
	"src/index.ts",
	"src/index.tsx",
	"src/index.mts",
	"src/index.js",
	"src/index.mjs",
	"index.ts",
	"index.js",
	"index.mjs",
	"lib/index.js",
];

/** Where a Python project says its package is named, from `pyproject.toml`. */
function pythonModuleName(files: FileTexts): string | undefined {
	for (const [path, file] of Object.entries(files)) {
		if (!file.ok || !path.toLowerCase().endsWith("pyproject.toml")) continue;
		try {
			const toml = parseToml(file.text);
			const project = isObject(toml.project) ? toml.project : {};
			const tool = isObject(toml.tool) ? toml.tool : {};
			const poetry = isObject(tool.poetry) ? tool.poetry : {};
			const name = project.name ?? poetry.name;
			if (typeof name === "string")
				return name.toLowerCase().replace(/-/g, "_");
		} catch {
			return undefined;
		}
	}
	return undefined;
}

const notALibraryFolder =
	/(^|\/)(tests?|docs?|examples?|scripts|benchmarks?)\//;

function pythonEntries(
	name: string | undefined,
	paths: readonly string[],
	known: ReadonlySet<string>,
): string[] {
	const named = name
		? [`${name}/__init__.py`, `src/${name}/__init__.py`, `${name}.py`].filter(
				(path) => known.has(path),
			)
		: [];
	if (named.length > 0) return named;
	return paths
		.filter(
			(path) =>
				path.endsWith("/__init__.py") &&
				path.split("/").length <= 3 &&
				!notALibraryFolder.test(path),
		)
		.sort((a, b) => a.split("/").length - b.split("/").length)
		.slice(0, 1);
}

/**
 * The files that most likely hold a library's public names: the entry points its package.json
 * names (the source behind a built path when the repository has it) or the usual `src/index.ts`; a
 * Python package's `__init__.py`; a Rust crate's `src/lib.rs`. At most three, nearest the top first.
 */
export function entryFilesToRead(files: FileTexts, tree: TreeFacts): string[] {
	const paths = tree.entries
		.filter((entry) => entry.type === "blob")
		.map((entry) => entry.path);
	const known = new Set(paths);
	const manifest = Object.entries(files)
		.filter(([path, file]) => file.ok && path === "package.json")
		.flatMap(([, file]) => (file.ok ? packageJsonEntries(file.text) : []));
	const javascript = [
		...manifest.map((path) => sourceOf(path, known) ?? path),
		...conventional,
	];
	const rust = known.has("src/lib.rs") ? ["src/lib.rs"] : [];
	const found = [
		...javascript,
		...pythonEntries(pythonModuleName(files), paths, known),
		...rust,
	].filter((path) => known.has(path));
	return [...new Set(found)].slice(0, mostEntryFiles);
}

/** The folder of a path, with its trailing slash (empty at the top). */
const folderOf = (path: string): string =>
	path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";

/** A relative import path joined to a folder: `src/` and `./a/../B` is `src/B`. */
function resolveRelative(folder: string, target: string): string {
	const parts = `${folder}${target}`.split("/");
	const resolved: string[] = [];
	for (const part of parts) {
		if (part === "" || part === ".") continue;
		if (part === "..") resolved.pop();
		else resolved.push(part);
	}
	return resolved.join("/");
}

const moduleSuffixes = [
	".ts",
	".tsx",
	".mts",
	".js",
	".jsx",
	".mjs",
	"/index.ts",
	"/index.tsx",
	"/index.js",
];

/**
 * The files an entry file re-exports everything from (`export * from './VStack'`), when they are in
 * the repository: a barrel file declares no names itself, so the names are one level down. At most
 * `most`, not counting files already read.
 */
export function reexportedFilesToRead(
	entry: FileTexts,
	tree: TreeFacts,
	most = 4,
): string[] {
	const known = new Set(tree.entries.map((item) => item.path));
	const found = Object.entries(entry).flatMap(([path, file]) => {
		if (!file.ok) return [];
		return [
			...withoutComments(file.text).matchAll(
				/\bexport\s+\*(?:\s+as\s+[\w$]+)?\s+from\s+['"](\.[^'"]*)['"]/g,
			),
		].flatMap((match) => {
			const base = resolveRelative(folderOf(path), match[1] ?? "");
			const target = [
				base,
				...moduleSuffixes.map((suffix) => base + suffix),
			].find(
				(candidate) =>
					known.has(candidate) && /\.[cm]?[jt]sx?$/.test(candidate),
			);
			return target === undefined || target in entry ? [] : [target];
		});
	});
	return [...new Set(found)].slice(0, most);
}
