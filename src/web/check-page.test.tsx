// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { tally, tallyLine } from "../report/status-label.ts";
import { App } from "./app.tsx";
import { createApp } from "./app-state.ts";
import { asBrowser } from "./test-support.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

// A recorded command-line tool (pod4g/hiper) read through a transport that reads like a browser:
// GitHub answers, its npm page does not let the page read it.
async function renderApp() {
	const recorded = await loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
	const app = createApp({ transport: () => asBrowser(recorded), now: clock });
	render(<App app={app} />);
	return app.check;
}

function fill(label: string, value: string) {
	fireEvent.input(screen.getByLabelText(label), { target: { value } });
}

async function checkHiper() {
	const store = await renderApp();
	fill("Code URL", "https://github.com/pod4g/hiper");
	fill("Playable URL", "https://www.npmjs.com/package/hiper");
	fireEvent.click(screen.getByRole("button", { name: "Check" }));
	await screen.findByRole("heading", { name: /^Verdict:/ });
	return store;
}

describe("the check page", () => {
	it("starts with a form and no results", async () => {
		await renderApp();
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
			"shipshape",
		);
		expect(screen.getByRole("form", { name: "Check a project" })).toBeTruthy();
		expect(screen.queryByRole("heading", { name: /^Verdict:/ })).toBeNull();
	});

	it("has a date field for an update, empty to begin with, kept in the form", async () => {
		const store = await renderApp();
		const field = screen.getByLabelText(
			"Date of the earlier submission (optional)",
		) as HTMLInputElement;
		expect(field.type).toBe("date");
		expect(field.value).toBe("");
		fill("Date of the earlier submission (optional)", "2026-11-02");
		expect(store.form.value.previousSubmissionDate).toBe("2026-11-02");
		expect(document.getElementById("earlier-hint")?.textContent).toContain(
			"what changed in the repository after that day",
		);
	});

	it("asks for the Code URL instead of checking nothing", async () => {
		const store = await renderApp();
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		expect((await screen.findByRole("alert")).textContent).toContain(
			"Enter the Code URL",
		);
		expect(store.state.value).toEqual({ status: "idle" });
	});

	it("shows the verdict, then the results grouped by area, failures first", async () => {
		await checkHiper();
		const areaHeadings = screen
			.getAllByRole("heading", { level: 3 })
			.map((heading) => heading.textContent);
		expect(areaHeadings.slice(0, 3)).toEqual([
			"Submission fields",
			"Code URL",
			"README",
		]);
		const readme = screen
			.getByRole("heading", { level: 3, name: "README" })
			.closest("section");
		expect(readme).not.toBeNull();
		const rows = within(readme as HTMLElement).getAllByRole("listitem");
		expect(rows.length).toBeGreaterThan(2);
		for (const row of rows) {
			expect(row.getAttribute("data-rule")).toMatch(/^README-/);
		}
	});

	it("moves keyboard focus to the verdict when the check finishes", async () => {
		await checkHiper();
		await waitFor(() => expect(document.activeElement?.id).toBe("verdict"));
	});

	it("says a page this browser may not read could not be read in this browser", async () => {
		await checkHiper();
		const row = document.querySelector('[data-rule="PLAY-REACHABLE"]');
		expect(row).not.toBeNull();
		expect(row?.textContent).toContain("Could not be read in this browser");
	});

	it("labels a rule that waits for the person, and one decided from data", async () => {
		await checkHiper();
		expect(
			document.querySelector('[data-rule="PLAY-WORKS"]')?.textContent,
		).toContain("Needs your answer");
		expect(
			document.querySelector('[data-rule="CODE-PUBLIC"]')?.textContent,
		).toContain("Checked");
	});

	it("counts in the banner what the report holds", async () => {
		const store = await checkHiper();
		const state = store.state.value;
		if (state.status !== "done") throw new Error("the check did not finish");
		const banner = document.querySelector(".banner") as HTMLElement;
		expect(
			within(banner).getByText(`${tallyLine(tally(state.report.results))}.`),
		).toBeTruthy();
		expect(banner.textContent).toContain("Verdict: ");
		// The rows shown are every result that applies.
		const shown = document.querySelectorAll(".result").length;
		expect(shown).toBe(state.report.results.length - state.report.counts.na);
	});

	it("says what could not be read because this is a browser, and what to run instead", async () => {
		await checkHiper();
		const banner = document.querySelector(".banner") as HTMLElement;
		expect(banner.textContent).toContain("because this is a browser");
		expect(banner.querySelector(".command")?.textContent).toBe(
			'node dist-cli/shipshape.mjs check "https://github.com/pod4g/hiper" --playable "https://www.npmjs.com/package/hiper"',
		);
	});

	it("keeps the rules written for other kinds of project in a closed list", async () => {
		await checkHiper();
		const details = document.querySelector("details.not-applicable");
		expect(details).not.toBeNull();
		expect(details?.hasAttribute("open")).toBe(false);
		expect(details?.textContent).toContain("HW-BOM");
	});

	it("touches the browser's storage only when the app is given it", async () => {
		const read = vi.spyOn(Storage.prototype, "getItem");
		const write = vi.spyOn(Storage.prototype, "setItem");
		await checkHiper();
		expect(read).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it("checks again with the project type the person chose", async () => {
		const store = await renderApp();
		fill("Code URL", "https://github.com/pod4g/hiper");
		fireEvent.change(screen.getByLabelText("Project type"), {
			target: { value: "cli" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(document.querySelector(".banner")?.textContent).toContain(
			"Project type: cli (chosen by you)",
		);
		expect(store.form.value.type).toBe("cli");
	});

	it("says so when the check itself breaks, and shows no results", async () => {
		const recorded = await loadFixtures([fixtureFolder("pod4g__hiper")]);
		const app = createApp({
			transport: () => asBrowser(recorded),
			now: () => {
				throw new Error("the clock broke");
			},
		});
		// The check's clock is the one that breaks; the page's own, which only names a day in the program choice, works.
		render(<App app={{ ...app, now: clock }} />);
		fill("Code URL", "https://github.com/pod4g/hiper");
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toContain("the clock broke");
		expect(screen.queryByRole("heading", { name: /^Verdict:/ })).toBeNull();
	});
});
