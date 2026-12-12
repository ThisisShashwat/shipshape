import { describe, expect, it } from "vitest";
import { projectTypes } from "../model/project-type.ts";
import { allExcept } from "./applies.ts";

describe("allExcept", () => {
	it("drops only the named types and keeps the order", () => {
		const types = allExcept("hardware", "contribution");
		expect(types).toHaveLength(projectTypes.length - 2);
		expect(types).not.toContain("hardware");
		expect(types).not.toContain("contribution");
		expect(types[0]).toBe("web-app");
	});

	it("keeps every type when none is named", () => {
		expect(allExcept()).toEqual([...projectTypes]);
	});
});
