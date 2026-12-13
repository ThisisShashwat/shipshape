// @vitest-environment happy-dom
import { cleanup, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FixtureTransport } from "../fetch/fixture.ts";
import { openApp } from "./test-render.tsx";

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
});

// The pages other than Check are loaded on first visit (page-modules.ts) by one component that sits
// in the same place for all three, so moving from one to another must show the new page and not the
// last one's code (a page that took the previous page's state rendered "[object Object]").
describe("moving between the pages", () => {
	const headings = {
		"#/queue": "Queue",
		"#/rules": "Rules",
		"#/settings": "Settings",
		"#/check": "Check a project",
	} as const;

	it.each([
		["#/rules", "#/settings"],
		["#/settings", "#/queue"],
		["#/queue", "#/rules"],
		["#/settings", "#/check"],
		["#/check", "#/rules"],
	] as const)(
		"%s then %s shows the second page and not the first",
		async (from, to) => {
			openApp(FixtureTransport.fromRecordings([]));
			location.hash = from;
			await screen.findByRole("heading", { level: 2, name: headings[from] });
			location.hash = to;
			await screen.findByRole("heading", { level: 2, name: headings[to] });
			expect(
				screen.queryByRole("heading", { level: 2, name: headings[from] }),
			).toBeNull();
			expect(document.body.textContent).not.toContain("[object Object]");
		},
	);

	it("goes round all of them and back to the first with every page whole", async () => {
		openApp(FixtureTransport.fromRecordings([]));
		for (const hash of [
			"#/queue",
			"#/rules",
			"#/settings",
			"#/queue",
		] as const) {
			location.hash = hash;
			await screen.findByRole("heading", { level: 2, name: headings[hash] });
		}
		expect(screen.getByLabelText(/Paste rows/)).toBeDefined();
	});
});
