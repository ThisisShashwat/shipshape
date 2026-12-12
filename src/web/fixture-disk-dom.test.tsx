// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	fixturesRoot,
	loadFixture,
} from "../fetch/fixture-disk.ts";

// A DOM test environment replaces `URL` with one that resolves a relative address against the page
// (`http://localhost:3000/`), so a loader that built its folder with `new URL(..., import.meta.url)`
// looked for the fixtures on that address and every component test failed to start.
describe("the fixture loader in a DOM test environment", () => {
	it("finds the fixtures folder on disk, not on the page's address", () => {
		expect(globalThis.location.href).toBe("http://localhost:3000/");
		expect(fixturesRoot.replaceAll("\\", "/")).toMatch(/\/fixtures\/$/);
		expect(fixturesRoot).not.toContain("localhost");
	});

	it("reads a recorded project", async () => {
		const transport = await loadFixture(fixtureFolder("pod4g__hiper"));
		const repo = await transport.get(
			"https://api.github.com/repos/pod4g/hiper",
		);
		expect(repo).toMatchObject({ readable: true, status: 200 });
	});
});
