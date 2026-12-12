import { describe, expect, it } from "vitest";
import { projectTypes } from "./project-type.ts";

describe("projectTypes", () => {
	it("lists the seventeen types of the requirements page, once each", () => {
		expect(projectTypes).toHaveLength(17);
		expect(new Set(projectTypes).size).toBe(17);
	});

	it("writes every id in lower-case words joined by hyphens", () => {
		for (const id of projectTypes) {
			expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
		}
	});
});
