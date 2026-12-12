// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { checkHiper, openApp } from "./test-render.tsx";

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
	location.hash = "";
});

const recorded = () =>
	loadFixtures([
		fixtureFolder("pod4g__hiper"),
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		registriesFolder,
	]);

/** Whether an element has some name a screen reader can say: a label around it or for it, or an ARIA name. */
function hasName(element: Element): boolean {
	if (element.getAttribute("aria-label")?.trim()) return true;
	if (element.getAttribute("aria-labelledby")) return true;
	const id = element.getAttribute("id");
	if (id && document.querySelector(`label[for="${id}"]`)) return true;
	return Boolean(element.closest("label")?.textContent?.trim());
}

/** The problems found on the page as it is: a list of plain sentences, empty when there are none. */
function audit(): string[] {
	const problems: string[] = [];

	const h1s = document.querySelectorAll("h1");
	if (h1s.length !== 1) problems.push(`${h1s.length} h1 headings, not 1`);

	let last = 0;
	for (const heading of document.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
		const level = Number(heading.tagName.slice(1));
		if (level > last + 1) {
			problems.push(
				`heading "${heading.textContent}" (h${level}) follows an h${last}`,
			);
		}
		last = level;
	}

	for (const control of document.querySelectorAll(
		"input:not([type=hidden]), select, textarea",
	)) {
		if (!hasName(control)) {
			problems.push(`a ${control.tagName.toLowerCase()} has no label`);
		}
	}
	for (const button of document.querySelectorAll("button")) {
		if (!button.textContent?.trim() && !button.getAttribute("aria-label")) {
			problems.push("a button has no name");
		}
	}
	for (const link of document.querySelectorAll("a")) {
		if (!link.textContent?.trim() && !link.getAttribute("aria-label")) {
			problems.push("a link has no name");
		}
	}

	for (const [selector, name] of [
		["main", "main"],
		["footer", "footer"],
		["nav[aria-label]", "named nav"],
	] as const) {
		const count = document.querySelectorAll(selector).length;
		if (count !== 1) problems.push(`${count} ${name} landmarks, not 1`);
	}

	const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
	for (const id of new Set(ids.filter((one, i) => ids.indexOf(one) !== i))) {
		problems.push(`the id "${id}" is used twice`);
	}

	for (const owner of document.querySelectorAll("[aria-controls]")) {
		const target = owner.getAttribute("aria-controls") ?? "";
		if (
			!document.getElementById(target) &&
			owner.getAttribute("aria-expanded") !== "false"
		) {
			problems.push(`aria-controls names a missing "${target}"`);
		}
	}

	// A status is never colour alone: each status mark has its word.
	for (const status of document.querySelectorAll(
		".status, .tag, [class*='verdict-']",
	)) {
		if (!status.textContent?.trim()) problems.push("a status has no words");
	}

	if (document.querySelectorAll('[role="status"]').length === 0) {
		problems.push("no live region for progress");
	}
	return problems;
}

describe("accessibility of every page", () => {
	it("the Check page, empty", async () => {
		openApp(await recorded());
		expect(audit()).toEqual([]);
	});

	it("the Check page with results and questions", async () => {
		openApp(await recorded());
		await checkHiper();
		expect(document.querySelectorAll(".result").length).toBeGreaterThan(20);
		expect(document.querySelectorAll(".question").length).toBeGreaterThan(3);
		expect(audit()).toEqual([]);
	});

	it("the Check page with the list of shortcuts open", async () => {
		openApp(await recorded());
		await checkHiper();
		fireEvent.keyDown(document.body, { key: "?" });
		expect(
			screen.getByRole("region", { name: "Keyboard shortcuts" }),
		).toBeTruthy();
		expect(audit()).toEqual([]);
	});

	it("the Queue page, with a preview and with the table", async () => {
		openApp(await recorded());
		location.hash = "#/queue";
		await screen.findByRole("heading", { level: 2, name: "Queue" });
		fireEvent.input(screen.getByLabelText(/Paste rows/), {
			target: {
				value:
					"Code URL\nhttps://github.com/pod4g/hiper\nhttps://github.com/ramazancetinkaya/snake-game",
			},
		});
		fireEvent.click(screen.getByRole("button", { name: "Preview the rows" }));
		expect(audit()).toEqual([]);
		fireEvent.click(screen.getByRole("button", { name: "Use these rows" }));
		fireEvent.click(screen.getByRole("button", { name: "Check the rows" }));
		await screen.findByText("All 2 rows are checked.");
		expect(document.querySelectorAll("tr[data-row]")).toHaveLength(2);
		expect(audit()).toEqual([]);
	});

	it("the Check page with a program's rules", async () => {
		openApp(await recorded());
		fireEvent.change(await screen.findByLabelText("Program rules (optional)"), {
			target: { value: "spud" },
		});
		await screen.findByRole("option", { name: "You Spud, We Spud" });
		fireEvent.input(screen.getByLabelText("Code URL"), {
			target: { value: "https://github.com/ramazancetinkaya/snake-game" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await screen.findByRole("heading", { name: /^Verdict:/ });
		await screen.findByRole("region", { name: "Rules of You Spud, We Spud" });
		expect(audit()).toEqual([]);
	});

	it("the Queue page with the program choice", async () => {
		openApp(await recorded());
		location.hash = "#/queue";
		await screen.findByRole("heading", { level: 2, name: "Queue" });
		await screen.findByRole("option", { name: "You Spud, We Spud" });
		expect(audit()).toEqual([]);
	});

	it("the Rules page, with the rules of the programs", async () => {
		openApp(await recorded());
		location.hash = "#/rules";
		await screen.findByRole("heading", { level: 2, name: "Rules" });
		await screen.findByRole("heading", { name: "Rules of programs" });
		expect(audit()).toEqual([]);
	});

	it("the Settings page, with the confirmation open", async () => {
		openApp(await recorded());
		location.hash = "#/settings";
		await screen.findByRole("heading", { level: 2, name: "Settings" });
		expect(audit()).toEqual([]);
		fireEvent.click(screen.getByRole("button", { name: "Clear everything" }));
		expect(audit()).toEqual([]);
	});
});

describe("the page itself", () => {
	it("declares its language and a viewport that lets a phone use its own width", async () => {
		const { readFileSync } = await import("node:fs");
		const html = readFileSync("index.html", "utf8");
		expect(html).toMatch(/<html lang="en">/);
		expect(html).toContain('content="width=device-width, initial-scale=1"');
	});

	it("shows the focus on whatever is focused, and never turns the outline off", async () => {
		const { readFileSync } = await import("node:fs");
		const css = readFileSync("src/web/style.css", "utf8");
		expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*3px solid/);
		expect(css).not.toMatch(/outline:\s*(none|0)\b/);
	});

	it("respects a request for less motion by animating only when allowed", async () => {
		const { readFileSync } = await import("node:fs");
		const css = readFileSync("src/web/style.css", "utf8");
		expect(css).toContain("prefers-reduced-motion: no-preference");
		expect(css).not.toMatch(/animation:/);
	});
});
