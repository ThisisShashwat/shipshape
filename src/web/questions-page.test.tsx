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
import { openIds } from "../report/questions.ts";
import { result } from "../report/test-report.ts";
import { QuestionPanel } from "./components/question-panel.tsx";
import { shownOrder } from "./questions.ts";
import { checkHiper, openApp, rowOf } from "./test-render.tsx";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

async function recordedHiper() {
	return loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
}

/** A finished check of the recorded project, and the order of its questions. */
async function checkedApp() {
	const recorded = await recordedHiper();
	const app = openApp(recorded);
	await checkHiper();
	const state = app.check.state.value;
	if (state.status !== "done") throw new Error("the check did not finish");
	const results = state.report.results;
	const order = shownOrder(results);
	const open = openIds(results);
	return {
		app,
		recorded,
		order,
		questions: order.filter((id) => open.has(id)),
	};
}

const press = (key: string, target: Element = document.body) =>
	fireEvent.keyDown(target, { key });

const answersOf = (app: Awaited<ReturnType<typeof checkedApp>>["app"]) =>
	Object.values(app.check.answers.value)[0] ?? {};

describe("a question on the page", () => {
	it("shows the question of each open rule with the four answers and their keys", async () => {
		const { questions } = await checkedApp();
		expect(questions.length).toBeGreaterThan(5);
		const works = within(rowOf("PLAY-WORKS"));
		expect(
			works.getByText(/does the main thing the project is meant to do work/, {
				selector: "legend",
			}),
		).toBeTruthy();
		const buttons = works
			.getAllByRole("button")
			.map((button) => button.getAttribute("aria-keyshortcuts"));
		expect(buttons).toEqual(["y", "n", "u", "a"]);
	});

	it("shows no question on a row the data decided", async () => {
		await checkedApp();
		expect(within(rowOf("README-PRESENT")).queryByRole("group")).toBeNull();
	});

	it("is answered by a click: the row says so, the counts change and nothing is asked again", async () => {
		const { recorded } = await checkedApp();
		const asked = recorded.requested.length;
		const waiting = () => document.querySelector(".waiting")?.textContent;
		const before = waiting();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^Yes/ }),
		);
		const row = rowOf("PLAY-WORKS");
		expect(row.textContent).toContain("Answered by you");
		expect(row.textContent).toContain("Pass");
		expect(
			within(row)
				.getByRole("button", { name: /^Yes/ })
				.getAttribute("aria-pressed"),
		).toBe("true");
		expect(waiting()).not.toBe(before);
		expect(recorded.requested).toHaveLength(asked);
	});

	it("takes an answer back", async () => {
		const { app } = await checkedApp();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^No\b/ }),
		);
		expect(answersOf(app)).toEqual({ "PLAY-WORKS": "no" });
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", {
				name: "Clear my answer",
			}),
		);
		expect(app.check.answers.value).toEqual({});
		expect(rowOf("PLAY-WORKS").textContent).toContain("Needs your answer");
	});

	it("says so when a page could not be read here, and still takes an answer", () => {
		const onAnswer = vi.fn();
		render(
			<QuestionPanel
				result={result("EXT-STORE", "review", {
					review: { kind: "unavailable", why: { reason: "browser-cors" } },
				})}
				question={{ text: "Is it listed?", evidence: ["Store link"] }}
				onAnswer={onAnswer}
			/>,
		);
		expect(screen.getByText(/could not read this here/)).toBeTruthy();
		expect(screen.getByText(/Look at: Store link/)).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: /^Yes/ }));
		expect(onAnswer).toHaveBeenCalledWith("yes");
	});
});

describe("the keyboard", () => {
	it("goes to the first question with ], answers with y n u, and moves on after each", async () => {
		const { app, questions } = await checkedApp();
		press("]");
		expect(rowOf(questions[0] ?? "").getAttribute("aria-current")).toBe("true");
		await waitFor(() =>
			expect(document.activeElement).toBe(rowOf(questions[0] ?? "")),
		);
		press("y");
		press("n");
		press("u");
		expect(answersOf(app)).toEqual({
			[questions[0] ?? ""]: "yes",
			[questions[1] ?? ""]: "no",
			[questions[2] ?? ""]: "unsure",
		});
		// The fourth question is now the one the keyboard is on.
		expect(rowOf(questions[3] ?? "").getAttribute("aria-current")).toBe("true");
		expect(document.querySelector(".waiting")?.textContent).toContain(
			`${questions.length - 3} questions wait`,
		);
		expect(document.querySelector(".notice")?.textContent).toContain(
			'answered "Not sure"',
		);
	});

	it("answers the first question when a key is pressed before any is chosen", async () => {
		const { app, questions } = await checkedApp();
		press("y");
		expect(answersOf(app)).toEqual({ [questions[0] ?? ""]: "yes" });
	});

	it("takes 'a' as 'does not apply' and keeps the row in view", async () => {
		const { app, questions } = await checkedApp();
		press("a");
		const id = questions[0] ?? "";
		expect(answersOf(app)).toEqual({ [id]: "na" });
		expect(rowOf(id).textContent).toContain("Answered by you");
		expect(rowOf(id).textContent).toContain("Not applicable");
	});

	it("changes an answer when a key is pressed on an answered row", async () => {
		const { app, questions } = await checkedApp();
		press("]");
		press("y");
		fireEvent.click(
			within(rowOf(questions[0] ?? "")).getByRole("button", { name: /^No\b/ }),
		);
		expect(answersOf(app)).toEqual({ [questions[0] ?? ""]: "no" });
	});

	it("moves through the results with j and k, and stops at the ends", async () => {
		const { order } = await checkedApp();
		const on = () =>
			[...document.querySelectorAll('[aria-current="true"]')].map((row) =>
				row.getAttribute("data-rule"),
			);
		press("j");
		expect(on()).toEqual([order[0]]);
		press("j");
		expect(on()).toEqual([order[1]]);
		press("k");
		press("k");
		expect(on()).toEqual([order[0]]);
	});

	it("jumps to the previous question with [ and round the end with ]", async () => {
		const { questions } = await checkedApp();
		const on = () =>
			document
				.querySelector('[aria-current="true"]')
				?.getAttribute("data-rule");
		press("[");
		expect(on()).toBe(questions.at(-1));
		press("]");
		expect(on()).toBe(questions[0]);
	});

	it("says what to do when the row it is on has no question", async () => {
		const { app, order, questions } = await checkedApp();
		const noQuestion = order.find((id) => !questions.includes(id));
		while (
			document
				.querySelector('[aria-current="true"]')
				?.getAttribute("data-rule") !== noQuestion
		) {
			press("j");
		}
		press("y");
		expect(document.querySelector(".notice")?.textContent).toContain(
			"has no question",
		);
		expect(app.check.answers.value).toEqual({});
	});

	it("does nothing while the person types in a field", async () => {
		const { app } = await checkedApp();
		const field = screen.getByLabelText("Description");
		field.focus();
		press("y", field);
		press("]", field);
		expect(app.check.answers.value).toEqual({});
		expect(document.querySelector('[aria-current="true"]')).toBeNull();
	});

	it("shows and hides the list of shortcuts with ? and Escape", async () => {
		await checkedApp();
		const toggle = screen.getByRole("button", { name: "Keyboard shortcuts" });
		expect(toggle.getAttribute("aria-expanded")).toBe("false");
		press("?");
		expect(
			screen.getByRole("region", { name: "Keyboard shortcuts" }),
		).toBeTruthy();
		expect(toggle.getAttribute("aria-expanded")).toBe("true");
		press("Escape");
		expect(
			screen.queryByRole("region", { name: "Keyboard shortcuts" }),
		).toBeNull();
		fireEvent.click(toggle);
		expect(
			screen.getByRole("region", { name: "Keyboard shortcuts" }),
		).toBeTruthy();
	});

	it("goes to the form with /, and the slash is not typed", async () => {
		await checkedApp();
		const notPrevented = fireEvent.keyDown(document.body, { key: "/" });
		expect(notPrevented).toBe(false);
		expect(document.activeElement?.id).toBe("code-url");
	});
});
