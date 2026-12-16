import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import preact from "@preact/preset-vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const entityTree = fileURLToPath(
	new URL("./src/analyse/html-entity-tree.ts", import.meta.url),
);

/**
 * The HTML parser reads named character references from a table of the standard's 2,231 names, 13 kB
 * of the engine file, of which READMEs and pages use a handful. This puts the short table of
 * src/analyse/html-entity-tree.ts in its place, in the file that imports the standard's from
 * `entities` (the parser's own decoder is used as it is). Used by the web build, the command line
 * build and the tests, so that all three read the same names.
 */
export function smallEntityTable(): Plugin {
	return {
		name: "small-entity-table",
		enforce: "pre",
		resolveId(source, importer) {
			if (importer === undefined || !/decode-data-html\.js$/.test(source))
				return;
			// Only the table that exports `htmlDecodeTree`, the one the parser reads: another copy of
			// `entities` in the tree (dom-serializer has one) names it differently and is left as it is.
			const file = resolve(dirname(importer), source);
			if (
				existsSync(file) &&
				readFileSync(file, "utf8").includes("htmlDecodeTree")
			) {
				return entityTree;
			}
		},
	};
}

/** The commit the app is built from, for its footer; "unknown" when there is no git history (a copy of the files, say). */
function buildCommit(): string {
	try {
		return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}).trim();
	} catch {
		return "unknown";
	}
}

// The two files that start a local server keep a fresh worker each, and so does the one that
// replaces a module with `vi.mock` (which would reach every later file of a shared worker). Every
// other test shares workers with its neighbours: the start-up of a worker, not the tests, was most
// of the time of the suite, and for a component test it is several seconds (a DOM, the app and
// the engine). The component tests clear the page, the address and the storage after each test
// (src/web/test-setup.ts) so that sharing is safe.
const serverTests = ["src/fetch/node.test.ts", "src/fetch/probe.test.ts"];
const mockedTests = [
	"src/web/engine-missing.test.tsx",
	"src/web/skeleton-missing.test.tsx",
];

export default defineConfig({
	plugins: [preact(), smallEntityTable()],
	base: "./",
	define: { __COMMIT__: JSON.stringify(buildCommit()) },
	test: {
		// Inlined so that the parser's decoder is built by Vite, with the short table above, as it is
		// in the app: left to Node, a test would read the standard's table that the app does not have.
		server: { deps: { inline: ["htmlparser2", "entities"] } },
		// The engine is loaded once per worker before the tests (src/web/test-warm.ts), so what a
		// test needs is its own work: the slowest takes under a second warm. Ten seconds is room
		// for a very busy machine; a test that passes does not wait for the limit, and a hang is
		// reported after ten seconds, not thirty.
		testTimeout: 10_000,
		projects: [
			{
				extends: true,
				test: {
					name: "pure",
					include: ["src/**/*.test.ts"],
					exclude: serverTests,
					isolate: false,
					setupFiles: ["src/web/test-warm.ts"],
				},
			},
			{
				extends: true,
				test: {
					name: "dom",
					include: ["src/**/*.test.tsx"],
					exclude: mockedTests,
					isolate: false,
					setupFiles: [
						"src/web/test-setup.ts",
						"src/web/test-warm.ts",
						"src/web/test-warm-pages.ts",
					],
				},
			},
			{
				extends: true,
				test: { name: "servers", include: serverTests },
			},
			{
				extends: true,
				test: {
					name: "mocked",
					include: mockedTests,
					setupFiles: ["src/web/test-setup.ts"],
				},
			},
		],
	},
});
