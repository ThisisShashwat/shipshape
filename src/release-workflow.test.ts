import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { seaTarget } from "../scripts/sea.ts";

// The release workflow cannot be run here (it runs on a tag, on three systems), so these tests parse
// it and keep its promises from being edited away: it runs on a version tag, only for a tag that
// names the package's version, only after the suite, it builds and tries an executable on each
// system before anything is released, and it attaches every file with its sum. Started by hand on
// a branch it is a dry run: the same builds and trials, no tag check and no release.
const text = readFileSync(".github/workflows/release.yml", "utf8");

type Step = {
	name?: string;
	if?: string;
	uses?: string;
	run?: string;
	with?: Record<string, unknown>;
	"working-directory"?: string;
};
type Job = {
	needs?: string | string[];
	if?: string;
	"runs-on": string;
	permissions?: Record<string, string>;
	strategy?: {
		"fail-fast"?: boolean;
		matrix: { include: { os: string; file: string }[] };
	};
	steps: Step[];
};
const workflow = parse(text) as {
	on: { push: { tags: string[] }; workflow_dispatch: null };
	permissions: Record<string, string>;
	jobs: Record<string, Job>;
};
const { bundle, executables, release } = workflow.jobs as {
	bundle: Job;
	executables: Job;
	release: Job;
};

/** The condition that tells a run for a tag from a run by hand on a branch. */
const forATag = "startsWith(github.ref, 'refs/tags/')";
/** A matrix value as a workflow writes it: `${{ matrix.file }}`. */
const matrix = (name: string) => `\${{ matrix.${name} }}`;
const runs = (job: Job) => job.steps.map((step) => step.run ?? "");
const at = (job: Job, part: string) =>
	job.steps.findIndex((step) => (step.run ?? "").includes(part));

describe("the release workflow", () => {
	it("runs when a version tag is pushed or when it is started by hand, and on nothing else", () => {
		expect(workflow.on).toEqual({
			push: { tags: ["v*"] },
			workflow_dispatch: null,
		});
		expect(text).not.toMatch(/branches:|pull_request|schedule:/);
	});

	it("has the three jobs, in order: the bundle, the executables from it, the release from both", () => {
		expect(Object.keys(workflow.jobs)).toEqual([
			"bundle",
			"executables",
			"release",
		]);
		expect(executables.needs).toBe("bundle");
		expect(release.needs).toEqual(["bundle", "executables"]);
	});

	it("checks that the tag names the version in package.json before it builds anything", () => {
		const tag = at(bundle, 'test "$GITHUB_REF_NAME" = "v$(node -p');
		expect(tag).toBeGreaterThan(-1);
		expect(tag).toBeLessThan(at(bundle, "npm ci"));
		expect(runs(bundle)[tag]).toContain("require('./package.json').version");
		expect(bundle.steps[tag]?.if).toBe(forATag);
	});

	it("runs the whole suite, which builds the bundle, before it sums and passes the bundle on", () => {
		expect(at(bundle, "npm test")).toBeGreaterThan(-1);
		expect(at(bundle, "npm test")).toBeLessThan(at(bundle, "sha256sum"));
		const upload = bundle.steps.find((step) =>
			step.uses?.startsWith("actions/upload-artifact@"),
		);
		expect(upload?.with?.path).toBe(
			"dist-cli/shipshape.mjs\ndist-cli/shipshape.mjs.sha256\n",
		);
		expect(upload?.with?.["if-no-files-found"]).toBe("error");
	});

	it("sums the single-file command line tool in the form sha256sum --check reads", () => {
		const sum = bundle.steps.find((step) => step.run?.includes("sha256sum"));
		expect(sum?.run).toBe("sha256sum shipshape.mjs > shipshape.mjs.sha256");
		expect(sum?.["working-directory"]).toBe("dist-cli");
	});
});

describe("the executables", () => {
	const { include } = executables.strategy?.matrix ?? { include: [] };

	it("are built on a machine of each system, and one that fails stops the release", () => {
		expect(include.map((entry) => entry.os)).toEqual([
			"ubuntu-latest",
			"windows-latest",
			"macos-latest",
		]);
		expect(executables.strategy?.["fail-fast"]).toBe(true);
		expect(executables["runs-on"]).toBe(matrix("os"));
	});

	it("are named as scripts/sea.ts names them: Linux and Windows on x64, macOS on arm64", () => {
		expect(include.map((entry) => entry.file)).toEqual([
			seaTarget("linux", "x64").file,
			seaTarget("win32", "x64").file,
			seaTarget("darwin", "arm64").file,
		]);
	});

	it("are built from the bundle of the first job, tried, and only then uploaded", () => {
		const download = executables.steps.findIndex((step) =>
			step.uses?.startsWith("actions/download-artifact@"),
		);
		const upload = executables.steps.findIndex((step) =>
			step.uses?.startsWith("actions/upload-artifact@"),
		);
		expect(executables.steps[download]?.with).toEqual({
			name: "bundle",
			path: "dist-cli",
		});
		expect(at(executables, "node scripts/build-sea.ts")).toBeGreaterThan(
			download,
		);
		expect(at(executables, "node scripts/smoke-sea.ts")).toBeGreaterThan(
			at(executables, "node scripts/build-sea.ts"),
		);
		expect(upload).toBeGreaterThan(
			at(executables, "node scripts/smoke-sea.ts"),
		);
		const uploaded = executables.steps[upload]?.with;
		expect(uploaded?.path).toBe(
			`dist-cli/${matrix("file")}\ndist-cli/${matrix("file")}.sha256\n`,
		);
		expect(uploaded?.["if-no-files-found"]).toBe("error");
	});

	it("are built with a Node that has --build-sea", () => {
		const node = executables.steps.find((step) =>
			step.uses?.startsWith("actions/setup-node@"),
		);
		expect(Number(node?.with?.["node-version"])).toBeGreaterThanOrEqual(26);
	});
});

describe("the release", () => {
	it("attaches every file the other jobs made, and only for a tag that exists", () => {
		const download = release.steps.find((step) =>
			step.uses?.startsWith("actions/download-artifact@"),
		);
		expect(download?.with).toEqual({
			path: "release-files",
			"merge-multiple": true,
		});
		const create = release.steps.find((step) =>
			step.run?.includes("gh release create"),
		);
		expect(create?.run).toContain("release-files/*");
		expect(create?.run).toContain("--verify-tag");
		expect(create?.run).toContain("--generate-notes");
	});

	it("is the only job that may write: the others read the repository and nothing more", () => {
		expect(workflow.permissions).toEqual({ contents: "read" });
		expect(release.permissions).toEqual({ contents: "write" });
		expect(bundle.permissions).toBeUndefined();
		expect(executables.permissions).toBeUndefined();
		expect(text).not.toMatch(/id-token|pages:|packages:/);
	});

	it("uses only actions at the major versions that were current when it was written", () => {
		const used = new Set(
			Object.values(workflow.jobs).flatMap((job) =>
				job.steps.flatMap((step) => (step.uses ? [step.uses] : [])),
			),
		);
		expect([...used].sort()).toEqual([
			"actions/checkout@v7",
			"actions/download-artifact@v8",
			"actions/setup-node@v7",
			"actions/upload-artifact@v7",
		]);
	});
});

describe("a run started by hand on a branch (the dry run)", () => {
	const conditional = (job: Job) => job.steps.filter((step) => step.if);

	it("skips the check of the tag, which a branch has not got, and nothing else of the bundle job", () => {
		expect(bundle.if).toBeUndefined();
		expect(conditional(bundle).map((step) => step.run)).toEqual([
			expect.stringContaining('test "$GITHUB_REF_NAME"'),
		]);
	});

	it("builds, tries and uploads every executable, as a run for a tag does", () => {
		expect(executables.if).toBeUndefined();
		expect(conditional(executables)).toEqual([]);
	});

	it("never creates a release: that job runs for a tag only", () => {
		expect(release.if).toBe(forATag);
		expect(conditional(release)).toEqual([]);
	});
});

describe("the build of the bundle", () => {
	it("names the file the build writes", () => {
		const config = readFileSync("vite.cli.config.ts", "utf8");
		expect(config).toContain("shipshape");
		expect(config).toContain("dist-cli");
	});
});
