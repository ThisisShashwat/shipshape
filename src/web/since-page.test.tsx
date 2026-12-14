// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { storageKey } from "./storage.ts";
import {
	brokenStorage,
	checkHiper,
	memoryStorage,
	openApp,
} from "./test-render.tsx";

// A maker fixes the README and checks again: the page says what changed since the check before,
// from what the browser kept of it.

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
});

const recorded = () =>
	loadFixtures([fixtureFolder("pod4g__hiper"), pagesFolder, registriesFolder]);
const section = () => document.querySelector("section.since");
const pressCheck = () =>
	fireEvent.click(screen.getByRole("button", { name: "Check" }));

describe("what the Check page says changed since the last check", () => {
	it("says nothing the first time a project is checked", async () => {
		openApp(await recorded());
		await checkHiper();
		expect(section()).toBeNull();
	});

	it("says, after a second check, that nothing changed and how the verdict stands", async () => {
		openApp(await recorded());
		await checkHiper();
		pressCheck();
		const heading = await screen.findByRole("heading", {
			name: /^Since the check of 2026-12-12 12:00 UTC$/,
		});
		expect(heading.closest("section")?.textContent).toMatch(
			/The verdict is still \w[\w ]*, and none of the \d+ rules compared changed\./,
		);
		// It sits under the verdict, before the buttons and the results.
		const verdict = screen.getByRole("heading", { name: /^Verdict:/ });
		expect(
			verdict.compareDocumentPosition(heading) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("names the rules that now pass, from the check of an earlier visit", async () => {
		const { store, values } = memoryStorage();
		const first = openApp(await recorded(), { storage: store });
		await checkHiper();
		cleanup();
		void first;
		// What the last visit found: one rule failed that passes now.
		const saved = JSON.parse(values.get(storageKey) ?? "{}");
		const [project] = Object.keys(saved.earlier);
		const statuses = saved.earlier[project as string].statuses as Record<
			string,
			string
		>;
		const rule = Object.keys(statuses).find((id) => statuses[id] === "pass");
		if (rule === undefined) throw new Error("no rule passes");
		statuses[rule] = "fail";
		saved.earlier[project as string].verdict = "ready";
		values.set(storageKey, JSON.stringify(saved));

		openApp(await recorded(), { storage: store });
		await checkHiper();
		const block = await screen.findByRole("heading", {
			name: /^Since the check of /,
		});
		const text = block.closest("section")?.textContent ?? "";
		expect(text).toContain("was Ready and is now Needs changes");
		expect(text).toContain(`1 rule now passes: ${rule}`);
	});

	it("goes when another project is checked, and does not break the page when nothing can be kept", async () => {
		openApp(await recorded(), { storage: brokenStorage });
		await checkHiper();
		pressCheck();
		await screen.findByRole("heading", { name: /^Since the check of / });
		fireEvent.input(screen.getByLabelText("Code URL"), {
			target: { value: "https://github.com/pod4g/hiper-other" },
		});
		pressCheck();
		await screen.findByText(/did not finish|could not be read|Verdict:/);
		expect(section()).toBeNull();
	});
});
