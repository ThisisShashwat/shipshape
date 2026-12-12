import { describe, expect, it } from "vitest";
import { projectTypes } from "../model/project-type.ts";
import { allExcept, appliesToTypes } from "./applies.ts";

describe("appliesToTypes", () => {
	it("`all` applies to every project, with or without a known type", () => {
		expect(appliesToTypes("all", ["hardware"])).toBe(true);
		expect(appliesToTypes("all", [])).toBe(true);
	});

	it("`software` applies to every type but hardware", () => {
		expect(appliesToTypes("software", ["cli"])).toBe(true);
		expect(appliesToTypes("software", ["hardware"])).toBe(false);
		expect(appliesToTypes("software", ["hardware", "web-app"])).toBe(true);
	});

	it("a list applies when one of the project's types is in it", () => {
		expect(appliesToTypes(["cli", "library"], ["library"])).toBe(true);
		expect(appliesToTypes(["cli", "library"], ["web-app", "cli"])).toBe(true);
		expect(appliesToTypes(["cli", "library"], ["web-app"])).toBe(false);
		expect(appliesToTypes(allExcept("contribution"), ["contribution"])).toBe(
			false,
		);
	});

	it("with no known type only `all` and `software` apply", () => {
		expect(appliesToTypes("software", [])).toBe(true);
		expect(appliesToTypes(["cli"], [])).toBe(false);
		expect(appliesToTypes(allExcept("contribution"), [])).toBe(false);
	});
});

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
