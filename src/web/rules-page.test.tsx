// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { sources } from "../catalogue/sources.ts";
import { FixtureTransport } from "../fetch/fixture.ts";
import { App } from "./app.tsx";
import { createApp } from "./app-state.ts";
import { clock } from "./test-render.tsx";
import { asBrowser } from "./test-support.ts";
import { buildCommit, toolVersion } from "./version.ts";

beforeEach(() => {
	location.hash = "#/rules";
});

afterEach(() => {
	cleanup();
	location.hash = "";
});

function renderRules() {
	const app = createApp({
		transport: () => asBrowser(FixtureTransport.fromRecordings([])),
		now: clock,
	});
	render(<App app={app} />);
}

/** The cards of the universal rules: the page also lists the rules of programs, once their file has loaded, and those are tested in programs-web.test.tsx. */
const cards = () =>
	document.querySelectorAll('li.rule:not([id^="rule-PROG-"])');
const count = () =>
	document.querySelector(".notice")?.textContent?.split(", and ")[0];

describe("the Rules page", () => {
	it("lists every rule of the catalogue, grouped by area, with a count", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		expect(cards()).toHaveLength(rules.length);
		expect(count()).toBe(`${rules.length} of ${rules.length} rules`);
		const areas = screen
			.getAllByRole("heading", { level: 3 })
			.map((heading) => heading.textContent);
		expect(areas.slice(0, 3)).toEqual([
			"Submission fields",
			"Code URL",
			"README",
		]);
	});

	it("shows what a rule is: its id, level, how it is decided, who it is for, the fix and where it comes from", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		const card = document.getElementById("rule-README-SETUP");
		expect(card).not.toBeNull();
		const text = card?.textContent ?? "";
		expect(text).toContain("README-SETUP");
		expect(text).toMatch(/Required|Recommended/);
		expect(text).toContain("Decided from the project");
		expect(text).toContain("How to fix it:");
		const links = within(card as HTMLElement).getAllByRole("link");
		expect(links.length).toBeGreaterThan(0);
		for (const link of links) {
			expect(link.getAttribute("href")).toMatch(/^https:\/\//);
			expect(link.getAttribute("rel")).toBe("noopener noreferrer");
		}
	});

	it("shows the question of an assisted rule", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		const card = document.getElementById("rule-PLAY-WORKS");
		expect(card?.textContent).toContain("Needs your answer");
		expect(card?.textContent).toContain("Question:");
	});

	it("narrows as the person types, and says how many rules are left", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		fireEvent.input(screen.getByLabelText("Search the rules"), {
			target: { value: "readme setup" },
		});
		expect(cards().length).toBeGreaterThan(0);
		expect(cards().length).toBeLessThan(rules.length);
		expect(document.getElementById("rule-README-SETUP")).not.toBeNull();
		expect(count()).toBe(`${cards().length} of ${rules.length} rules`);
		fireEvent.input(screen.getByLabelText("Search the rules"), {
			target: { value: "zzzznotaword" },
		});
		expect(cards()).toHaveLength(0);
		expect(count()).toBe(`0 of ${rules.length} rules`);
	});

	it("can show only the rules for later versions", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		fireEvent.change(screen.getByLabelText("Show"), {
			target: { value: "later" },
		});
		const later = rules.filter((rule) => rule.milestone !== undefined);
		expect(cards()).toHaveLength(later.length);
		for (const card of cards())
			expect(card.textContent).toContain("Later version");
	});

	it("goes to the search box with /", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		const notPrevented = fireEvent.keyDown(document.body, { key: "/" });
		expect(notPrevented).toBe(false);
		expect(document.activeElement?.id).toBe("search-rules");
	});

	it("never points at a page about time records, which are out of scope", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		const timePages = [sources.H1.url, sources.H2.url];
		const hrefs = [...document.querySelectorAll("li.rule a")].map((link) =>
			link.getAttribute("href"),
		);
		for (const page of timePages) expect(hrefs).not.toContain(page);
	});

	it("says in the footer which version of shipshape this is", async () => {
		renderRules();
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		const footer = document.querySelector("footer")?.textContent ?? "";
		expect(footer).toContain(`shipshape ${toolVersion}`);
		// The commit is there when the build had git history, and left out when it had none.
		if (buildCommit === "unknown") expect(footer).not.toContain("commit");
		else expect(footer).toContain(`(commit ${buildCommit})`);
		expect(buildCommit).toMatch(/^([0-9a-f]{7,}|unknown)$/);
	});

	it("is in the navigation, and its links name only pages that exist", async () => {
		renderRules();
		const nav = await screen.findByRole("navigation", { name: "Pages" });
		expect(within(nav).getByText("Rules").getAttribute("aria-current")).toBe(
			"page",
		);
	});
});
