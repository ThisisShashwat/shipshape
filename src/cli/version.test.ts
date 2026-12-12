import { describe, expect, it } from "vitest";
import { versionLine } from "./version.ts";

describe("versionLine", () => {
	it("is the package name and a semantic version", () => {
		expect(versionLine()).toMatch(/^shipshape \d+\.\d+\.\d+$/);
	});
});
