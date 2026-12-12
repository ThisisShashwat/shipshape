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

// The two files that start a local server and the component tests (a DOM per file) keep a
// fresh worker for each file. Every other test is pure, so its files share workers: the
// start-up of a worker, not the tests, was most of the time of the suite.
const isolatedTests = [
	"src/fetch/node.test.ts",
	"src/fetch/probe.test.ts",
	"src/**/*.test.tsx",
];

export default defineConfig({
	plugins: [preact()],
	base: "./",
	define: { __COMMIT__: JSON.stringify(buildCommit()) },
	test: {
		// A test that reads recorded files and runs a whole check can take a few seconds on a busy
		// machine; a test that passes does not wait for this, so a generous limit costs nothing.
		testTimeout: 30_000,
		projects: [
			{
				extends: true,
				test: {
					name: "pure",
					include: ["src/**/*.test.ts"],
					exclude: isolatedTests,
					isolate: false,
				},
			},
			{
				extends: true,
				test: {
					name: "isolated",
					include: isolatedTests,
					setupFiles: ["src/web/test-setup.ts"],
				},
			},
		],
	},
});
