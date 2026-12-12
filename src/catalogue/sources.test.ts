import { describe, expect, it } from "vitest";
import { sourceKeys } from "../model/source-key.ts";
import { rules } from "./index.ts";
import { cite, citedPages, sources } from "./sources.ts";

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

describe("citedPages", () => {
	const hourly = /hours?\b|deflation/i;

	it("leaves out the citations of the time record pages, and only those", () => {
		const pages = citedPages({
			sources: [
				cite("F", "Code URL, item 4"),
				cite("H1", "Reason for Deflation 1, bullet 1"),
				cite("C", "Spot-check Verdicts"),
				cite("H2"),
			],
		});
		expect(pages).toEqual([
			{ ...sources.F, section: "Code URL, item 4" },
			{ ...sources.C, section: "Spot-check Verdicts" },
		]);
	});

	it("gives a page without a section no section", () => {
		expect(citedPages({ sources: [cite("G1")] })).toEqual([sources.G1]);
	});

	it("never leads a report to a page about time records, for any rule of the catalogue", () => {
		for (const rule of rules) {
			for (const page of citedPages(rule)) {
				expect(`${page.title} ${page.section ?? ""}`).not.toMatch(hourly);
			}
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
