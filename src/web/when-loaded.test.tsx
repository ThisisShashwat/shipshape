// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { onceLoaded } from "../model/once-loaded.ts";
import { WhenLoaded } from "./components/when-loaded.tsx";

afterEach(() => {
	cleanup();
});

/** A loader whose file arrives, or fails, when the test says so. Synthetic: no file is fetched. */
function controlled<T>(value: T) {
	let settle: (arrives: boolean) => void = () => {};
	let attempts = 0;
	const loader = onceLoaded<T>(() => {
		attempts += 1;
		return new Promise((resolve, reject) => {
			settle = (arrives) =>
				arrives ? resolve(value) : reject(new Error("offline"));
		});
	});
	return {
		loader,
		settle: (arrives: boolean) => settle(arrives),
		attempts: () => attempts,
	};
}

const page = ([word]: [string]) => (
	<h2 id="page-title" tabIndex={-1}>
		The page says {word}
	</h2>
);

describe("a page that loads when it is opened", () => {
	it("opens at once when its code has been fetched before", async () => {
		const { loader, settle } = controlled("hello");
		const first = loader.load();
		settle(true);
		await first;
		render(
			<WhenLoaded title="Test" needs={[loader]}>
				{page}
			</WhenLoaded>,
		);
		expect(
			screen.getByRole("heading", { name: "The page says hello" }),
		).toBeDefined();
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("says it is loading, then shows the page", async () => {
		const { loader, settle } = controlled("hello");
		render(
			<WhenLoaded title="Test" needs={[loader]}>
				{page}
			</WhenLoaded>,
		);
		expect((await screen.findByRole("status")).textContent).toBe(
			"Loading the Test page.",
		);
		expect(screen.queryByRole("heading")).toBeNull();
		settle(true);
		await screen.findByRole("heading", { name: "The page says hello" });
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("waits for every file the page needs", async () => {
		const one = controlled("one");
		const two = controlled("two");
		render(
			<WhenLoaded title="Test" needs={[one.loader, two.loader]}>
				{([a, b]) => (
					<p>
						{a} and {b}
					</p>
				)}
			</WhenLoaded>,
		);
		one.settle(true);
		await waitFor(() => expect(one.loader.loaded()).toBe("one"));
		expect(screen.getByRole("status")).toBeDefined();
		two.settle(true);
		await screen.findByText("one and two");
	});

	it("says when the code could not be fetched, and fetches again on request", async () => {
		const { loader, settle, attempts } = controlled("hello");
		render(
			<WhenLoaded title="Queue" needs={[loader]}>
				{page}
			</WhenLoaded>,
		);
		settle(false);
		const alert = await screen.findByRole("alert");
		expect(alert.textContent).toBe(
			"The code of the Queue page could not be loaded. Check your connection, then try again or reload the page.",
		);
		expect(alert.textContent).not.toContain("should not have");
		expect(attempts()).toBe(1);

		fireEvent.click(screen.getByRole("button", { name: "Try again" }));
		await screen.findByRole("status");
		expect(attempts()).toBe(2);
		settle(true);
		await screen.findByRole("heading", { name: "The page says hello" });
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("gives the keyboard focus to the page's heading when the placeholder had it", async () => {
		const { loader, settle } = controlled("hello");
		render(
			<WhenLoaded title="Test" needs={[loader]}>
				{page}
			</WhenLoaded>,
		);
		const placeholder = await screen.findByRole("status");
		placeholder.focus();
		expect(document.activeElement).toBe(placeholder);
		settle(true);
		const heading = await screen.findByRole("heading");
		await waitFor(() => expect(document.activeElement).toBe(heading));
	});

	it("leaves the focus alone when the person has moved it elsewhere", async () => {
		const { loader, settle } = controlled("hello");
		render(
			<>
				<button type="button">Elsewhere</button>
				<WhenLoaded title="Test" needs={[loader]}>
					{page}
				</WhenLoaded>
			</>,
		);
		const button = screen.getByRole("button", { name: "Elsewhere" });
		button.focus();
		settle(true);
		await screen.findByRole("heading");
		expect(document.activeElement).toBe(button);
	});
});
