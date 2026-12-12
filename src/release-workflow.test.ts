import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The release workflow cannot be run here, so these tests keep its promises from being edited away:
// it runs on a version tag, only for a tag that names the package's version, only after the suite,
// and it attaches the bundle and its sum.
const workflow = readFileSync(".github/workflows/release.yml", "utf8");

describe("the release workflow", () => {
	it("runs when a version tag is pushed, and on nothing else", () => {
		expect(workflow).toMatch(/on:\s+push:\s+tags: \["v\*"\]/);
		expect(workflow).not.toMatch(/branches:|pull_request|workflow_dispatch/);
	});

	it("checks that the tag names the version in package.json before it builds anything", () => {
		const tag = workflow.indexOf('test "$GITHUB_REF_NAME" = "v$(node -p');
		expect(tag).toBeGreaterThan(-1);
		expect(tag).toBeLessThan(workflow.indexOf("npm ci"));
		expect(workflow).toContain("require('./package.json').version");
	});

	it("runs the whole suite, which builds the bundle, before it releases", () => {
		expect(workflow.indexOf("run: npm test")).toBeGreaterThan(-1);
		expect(workflow.indexOf("run: npm test")).toBeLessThan(
			workflow.indexOf("gh release create"),
		);
	});

	it("attaches the single-file command line tool and its SHA-256 sum", () => {
		expect(workflow).toContain(
			"sha256sum shipshape.mjs > shipshape.mjs.sha256",
		);
		expect(workflow).toContain(
			"dist-cli/shipshape.mjs dist-cli/shipshape.mjs.sha256",
		);
		expect(workflow).toContain("--verify-tag");
	});

	it("asks for the permission to write a release and no more", () => {
		expect(workflow).toMatch(/permissions:\s+contents: write\s/);
		expect(workflow).not.toMatch(/id-token|pages:|packages:/);
	});

	it("names the file the build writes", () => {
		const config = readFileSync("vite.cli.config.ts", "utf8");
		expect(config).toContain("shipshape");
		expect(config).toContain("dist-cli");
	});
});
