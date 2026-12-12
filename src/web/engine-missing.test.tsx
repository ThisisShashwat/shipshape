// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FixtureTransport } from "../fetch/fixture.ts";
import { fill, openApp } from "./test-render.tsx";

// The code of the checks is a second file (see engine.ts). When it cannot be fetched, a person is
// told that, in words that do not blame the project or ask for a bug report. Here the load fails
// on purpose; the end-to-end test does the same in a real browser.
vi.mock("./engine.ts", async (importOriginal) => {
	const original = await importOriginal<typeof import("./engine.ts")>();
	return {
		...original,
		loadEngine: () =>
			Promise.reject(new original.EngineLoadError(new Error("offline"))),
	};
});

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
});

// Nothing is asked of any site: the engine never loads, so the transport is never used.
const unused = () => FixtureTransport.fromRecordings([]);

describe("when the code of the checks cannot be loaded", () => {
	it("the Check page says so, and shows no verdict", async () => {
		openApp(unused());
		fill("Code URL", "https://github.com/o/r");
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain(
			"The code that runs the checks could not be loaded, so nothing was checked.",
		);
		expect(alert.textContent).not.toContain("Please report it");
		expect(screen.queryByRole("heading", { name: /^Verdict:/ })).toBeNull();
	});

	it("the Queue page says so, and keeps the rows", async () => {
		openApp(unused());
		location.hash = "#/queue";
		await screen.findByRole("heading", { level: 2, name: "Queue" });
		fireEvent.input(screen.getByLabelText(/Paste rows/), {
			target: { value: "Code URL\nhttps://github.com/o/r" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Preview the rows" }));
		fireEvent.click(screen.getByRole("button", { name: "Use these rows" }));
		fireEvent.click(screen.getByRole("button", { name: "Check the rows" }));
		const status = await screen.findByText(
			/could not be loaded, so no row was read/,
		);
		expect(status.textContent).not.toContain("should not have");
		expect(
			screen.getByRole("button", { name: "Check the rows" }),
		).toBeDefined();
	});
});
