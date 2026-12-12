import { execFileSync } from "node:child_process";
import preact from "@preact/preset-vite";
import { defineConfig } from "vitest/config";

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
const mockedTests = ["src/web/engine-missing.test.tsx"];

export default defineConfig({
	plugins: [preact()],
	base: "./",
	define: { __COMMIT__: JSON.stringify(buildCommit()) },
	test: {
		// The slowest test (the first of a component worker, which loads the engine) takes about
		// three seconds on a loaded machine, so ten is room for a busier one; a test that passes
		// does not wait for the limit, and a hang is reported after ten seconds, not thirty.
		testTimeout: 10_000,
		projects: [
			{
				extends: true,
				test: {
					name: "pure",
					include: ["src/**/*.test.ts"],
					exclude: serverTests,
					isolate: false,
				},
			},
			{
				extends: true,
				test: {
					name: "dom",
					include: ["src/**/*.test.tsx"],
					exclude: mockedTests,
					isolate: false,
					setupFiles: ["src/web/test-setup.ts"],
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
