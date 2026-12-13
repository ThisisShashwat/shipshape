// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { checkHiper, openApp } from "./test-render.tsx";

// The text of a starting README is a file of its own (engine/skeleton-text.ts), fetched when a
// person asks for the README. Here that fetch fails on purpose, as it does offline.
vi.mock("../engine/skeleton-text.ts", () => {
	throw new Error("offline");
});

afterEach(() => {
	cleanup();
});

describe("when the code that writes the starting README cannot be loaded", () => {
	it("the Check page still offers the button, says what went wrong when it is pressed, and shows no README", async () => {
		openApp(
			await loadFixtures([
				fixtureFolder("pod4g__hiper"),
				pagesFolder,
				registriesFolder,
			]),
		);
		await checkHiper();
		fireEvent.click(
			screen.getByRole("button", { name: "Copy a starting README" }),
		);
		await waitFor(() =>
			expect(document.querySelector(".notice")?.textContent).toContain(
				"The code that writes the starting README could not be loaded. Check your connection, then press the button again.",
			),
		);
		expect(screen.queryByLabelText("Starting README")).toBeNull();
	});
});
