import { describe, expect, it } from "vitest";
import { sourceKeys } from "../model/source-key.ts";
import { cite, sources } from "./sources.ts";

describe("sources", () => {
	it("has a title and an https URL for every source key", () => {
		for (const key of sourceKeys) {
			const source = sources[key];
			expect(source.title.length).toBeGreaterThan(0);
			expect(new URL(source.url).protocol).toBe("https:");
		}
	});

	it("spells Hack Club exactly", () => {
		for (const { title } of Object.values(sources)) {
			expect(title.replace(/Hack Club/g, "")).not.toMatch(/hack\s*club/i);
		}
	});
});

describe("cite", () => {
	it("leaves the section out when there is none", () => {
		expect(cite("G1")).toEqual({ key: "G1" });
	});

	it("keeps the section when there is one", () => {
		expect(cite("F", "Code URL, item 3")).toEqual({
			key: "F",
			section: "Code URL, item 3",
		});
	});
});
