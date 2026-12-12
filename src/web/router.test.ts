import { describe, expect, it } from "vitest";
import { hrefOf, pageOf, pages, titleOf } from "./router.ts";

describe("pageOf", () => {
	it.each([
		["#/check", "check"],
		["#/settings", "settings"],
		["#/queue", "queue"],
		["#/rules", "rules"],
		["#settings", "settings"],
		["#/settings/", "settings"],
		["#/settings?x=1", "settings"],
	] as const)("%s is the %s page", (hash, page) => {
		expect(pageOf(hash)).toBe(page);
	});

	it.each(["", "#", "#/", "#/nowhere", "#/about", "#/Settings"])(
		"%j is the Check page, the one that always exists",
		(hash) => {
			expect(pageOf(hash)).toBe("check");
		},
	);
});

describe("pages", () => {
	it("has a link that leads back to the page it names, and a title", () => {
		for (const page of pages) {
			expect(pageOf(hrefOf(page.id))).toBe(page.id);
			expect(titleOf(page.id)).toBe(page.title);
		}
	});

	it("has distinct ids", () => {
		expect(new Set(pages.map((page) => page.id)).size).toBe(pages.length);
	});
});
