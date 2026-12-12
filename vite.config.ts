import preact from "@preact/preset-vite";
import { defineConfig } from "vitest/config";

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
	test: {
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
				},
			},
		],
	},
});
