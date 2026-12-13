// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { checkHiper, fill, openApp } from "./test-render.tsx";

// A check repeated within a minute reads GitHub's answers of the one before (the browser's cache,
// and GitHub's own, hold them for 60 seconds), and the page says so. The clock of these tests never
// moves, so a second check is always inside the minute.

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
});

const hint = /GitHub keeps each answer for a minute/;
const status = () => document.querySelector(".progress")?.textContent ?? "";
const recorded = () =>
	loadFixtures([fixtureFolder("pod4g__hiper"), pagesFolder, registriesFolder]);

describe("a check repeated within a minute", () => {
	it("says nothing the first time", async () => {
		openApp(await recorded());
		await checkHiper();
		expect(status()).toBe("");
	});

	it("says the answers may be a minute old, once the second check is on view, and tells what to do", async () => {
		openApp(await recorded());
		await checkHiper();
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await waitFor(() => expect(status()).toMatch(hint));
		expect(status()).toContain(
			"If you have just pushed a change, wait a minute and press Check again.",
		);
		// It is in the live region that announces the progress, so a screen reader says it.
		expect(document.querySelector(".progress")?.getAttribute("role")).toBe(
			"status",
		);
		expect(screen.getByRole("heading", { name: /^Verdict:/ })).toBeDefined();
	});

	it("goes when another project is checked", async () => {
		openApp(await recorded());
		await checkHiper();
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await waitFor(() => expect(status()).toMatch(hint));
		fill("Code URL", "https://github.com/pod4g/hiper-other");
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await waitFor(() => expect(status()).not.toMatch(hint));
	});
});
