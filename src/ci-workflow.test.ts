import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// The CI workflow cannot be run here, so this parses it and keeps its coverage from being edited
// away by accident: the suite runs on Linux, Windows and macOS with the two Node lines, except that
// macOS runs one of them (GitHub's macOS runners are scarce), and the browser tests run on Linux.
const workflow = parse(readFileSync(".github/workflows/ci.yml", "utf8")) as {
	jobs: {
		test: {
			strategy: {
				matrix: {
					os: string[];
					node: number[];
					exclude?: { os: string; node: number }[];
				};
			};
		};
		e2e: { "runs-on": string };
	};
};
const { os, node, exclude = [] } = workflow.jobs.test.strategy.matrix;

/** The jobs the matrix makes: every system with every Node line, less what is excluded. */
const jobs = os
	.flatMap((system) => node.map((line) => ({ os: system, node: line })))
	.filter(
		(job) => !exclude.some((out) => out.os === job.os && out.node === job.node),
	);

describe("the CI workflow", () => {
	it("runs the suite on Linux, Windows and macOS", () => {
		expect(new Set(jobs.map((job) => job.os))).toEqual(
			new Set(["ubuntu-latest", "windows-latest", "macos-latest"]),
		);
	});

	it("runs both Node lines on Linux and Windows and the newer one on macOS", () => {
		const lines = (system: string) =>
			jobs.filter((job) => job.os === system).map((job) => job.node);
		expect(lines("ubuntu-latest")).toEqual([24, 26]);
		expect(lines("windows-latest")).toEqual([24, 26]);
		expect(lines("macos-latest")).toEqual([26]);
	});

	it("asks for one macOS runner, not two", () => {
		expect(jobs.filter((job) => job.os === "macos-latest")).toHaveLength(1);
	});

	it("runs the browser tests on Linux", () => {
		expect(workflow.jobs.e2e["runs-on"]).toBe("ubuntu-latest");
	});
});
