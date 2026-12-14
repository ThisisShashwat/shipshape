// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { Transport } from "../fetch/transport.ts";
import { fill, openApp } from "./test-render.tsx";

// The Check page over a recorded project (ramazancetinkaya/snake-game) whose README is replaced by a
// synthetic one in Polish: the rules that look for English words cannot judge it, so they ask.

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
	location.hash = "";
});

const snake = "https://github.com/ramazancetinkaya/snake-game";
const polish = `# Wąż\n\n${"Ta gra pozwala sterować wężem po planszy i zjadać jabłka, aż do końca rundy. ".repeat(14)}\n\n## Sterowanie\n\nStrzałki.\n`;

/** The recorded project, answering for its README with the Polish one. */
async function inPolish(): Promise<Transport> {
	const inner: Transport = await loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		registriesFolder,
	]);
	return {
		kind: inner.kind,
		get: async (url, options) => {
			const reply = await inner.get(url, options);
			return url.endsWith("/snake-game/readme") && reply.readable
				? { ...reply, body: polish }
				: reply;
		},
		probe: (url, options) => inner.probe(url, options),
		loadImage: (url, options) => inner.loadImage(url, options),
	};
}

async function check() {
	openApp(await inPolish());
	fill("Code URL", snake);
	fireEvent.click(screen.getByRole("button", { name: "Check" }));
	await screen.findByRole("heading", { name: /^Verdict:/ });
}

const rowOf = (ruleId: string) => {
	const row = document.querySelector(`[data-rule="${ruleId}"]`);
	if (!(row instanceof HTMLElement)) throw new Error(`no row for ${ruleId}`);
	return row;
};

describe("a rule that looks for English words, on a README in another language", () => {
	it("shows the question in its row, with the four answers, and keeps the advice", async () => {
		await check();
		const row = rowOf("README-SETUP");
		expect(row.textContent).toContain("Needs your answer");
		expect(row.textContent).toContain("does not look like it is in English");
		expect(
			within(row).getByText(
				/does the project meet this rule: "The README explains how to set the project up"\?/,
				{ selector: "legend" },
			),
		).toBeTruthy();
		expect(
			within(row)
				.getAllByRole("button")
				.map((button) => button.getAttribute("aria-keyshortcuts")),
		).toEqual(["y", "n", "u", "a"]);
	});

	it("takes yes: the rule passes, the answer is shown, and the question can be changed", async () => {
		await check();
		fireEvent.click(
			within(rowOf("README-SETUP")).getByRole("button", { name: /^Yes/ }),
		);
		const row = rowOf("README-SETUP");
		expect(row.textContent).toContain("Answered by you");
		expect(row.textContent).toContain("Pass");
		expect(
			within(row).getAllByRole("button", {
				name: /^(Yes|No\b|Not sure|Does not apply)/,
			}),
		).toHaveLength(4);
	});

	it("takes no: the rule fails with its advice and the verdict is Needs changes", async () => {
		await check();
		fireEvent.click(
			within(rowOf("README-SETUP")).getByRole("button", { name: /^No\b/ }),
		);
		const row = rowOf("README-SETUP");
		expect(row.textContent).toContain("Fail");
		expect(row.textContent).toContain("How to fix it:");
		expect(
			screen.getByRole("heading", { name: /^Verdict:/ }).textContent,
		).toContain("Needs changes");
	});

	it("is reached with [ and answered from the keyboard", async () => {
		await check();
		fireEvent.keyDown(document.body, { key: "]" });
		const current = document.querySelector('[aria-current="true"]');
		expect(current?.getAttribute("data-rule")).toBeTruthy();
		fireEvent.keyDown(document.body, { key: "y" });
		expect(document.querySelector(".notice")?.textContent).toContain(
			'answered "Yes"',
		);
	});
});
