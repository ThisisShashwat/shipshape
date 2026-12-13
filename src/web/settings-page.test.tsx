// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
	rowOf,
} from "./test-render.tsx";

const secret = "ghp_a_secret_token_value";

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	document.documentElement.removeAttribute("data-theme");
});

const recordedHiper = () =>
	loadFixtures([fixtureFolder("pod4g__hiper"), pagesFolder, registriesFolder]);

async function goToSettings() {
	location.hash = "#/settings";
	await screen.findByRole("heading", { level: 2, name: "Settings" });
}

const notice = () => document.querySelector(".notice")?.textContent;
const stored = (values: Map<string, string>) => values.get(storageKey) ?? "";

describe("the pages", () => {
	it("lists the pages that exist and marks the one on view", async () => {
		openApp(await recordedHiper());
		const nav = screen.getByRole("navigation", { name: "Pages" });
		const links = within(nav).getAllByRole("link");
		expect(links.map((link) => link.textContent)).toEqual([
			"Check",
			"Queue",
			"Rules",
			"Packs",
			"Settings",
		]);
		expect(links[0]?.getAttribute("aria-current")).toBe("page");
		expect(links[1]?.getAttribute("aria-current")).toBeNull();
	});

	it("follows the hash, says so in the title and moves focus to the new page", async () => {
		openApp(await recordedHiper());
		await goToSettings();
		await waitFor(() => expect(document.activeElement?.id).toBe("page-title"));
		expect(document.title).toBe("Settings · shipshape");
		expect(
			within(screen.getByRole("navigation"))
				.getByText("Settings")
				.getAttribute("aria-current"),
		).toBe("page");
		location.hash = "#/check";
		await screen.findByRole("form", { name: "Check a project" });
		await waitFor(() => expect(document.title).toBe("shipshape"));
	});

	it("shows the Check page for a page nobody knows", async () => {
		location.hash = "#/about";
		openApp(await recordedHiper());
		expect(screen.getByRole("form", { name: "Check a project" })).toBeTruthy();
	});

	it("keeps the result of a check while the person looks at the settings", async () => {
		openApp(await recordedHiper());
		await checkHiper();
		await goToSettings();
		location.hash = "#/check";
		expect(
			await screen.findByRole("heading", { name: /^Verdict:/ }),
		).toBeTruthy();
	});
});

describe("the GitHub token", () => {
	it("is held in memory, not stored, until the person asks to remember it", async () => {
		const { store, values } = memoryStorage();
		const app = openApp(await recordedHiper(), { storage: store });
		await goToSettings();
		fireEvent.input(screen.getByLabelText("Token"), {
			target: { value: ` ${secret} ` },
		});
		expect(app.settings.token.value).toBe(secret);
		expect(stored(values)).not.toContain(secret);

		fireEvent.click(screen.getByLabelText("Remember it on this device"));
		expect(stored(values)).toContain(secret);
	});

	it("is hidden as it is typed", async () => {
		openApp(await recordedHiper());
		await goToSettings();
		expect(screen.getByLabelText("Token").getAttribute("type")).toBe(
			"password",
		);
	});

	it("is forgotten from the field, from memory and from storage", async () => {
		const { store, values } = memoryStorage();
		const app = openApp(await recordedHiper(), { storage: store });
		await goToSettings();
		fireEvent.input(screen.getByLabelText("Token"), {
			target: { value: secret },
		});
		fireEvent.click(screen.getByLabelText("Remember it on this device"));
		fireEvent.click(screen.getByRole("button", { name: "Forget the token" }));
		expect(app.settings.token.value).toBe("");
		expect((screen.getByLabelText("Token") as HTMLInputElement).value).toBe("");
		expect(stored(values)).not.toContain(secret);
		expect(notice()).toBe("The token is forgotten.");
	});

	it("is restored after a reload only when it was remembered", async () => {
		const { store } = memoryStorage();
		const first = openApp(await recordedHiper(), { storage: store });
		await goToSettings();
		fireEvent.input(screen.getByLabelText("Token"), {
			target: { value: secret },
		});
		expect(first.settings.token.value).toBe(secret);
		cleanup();
		expect(
			openApp(await recordedHiper(), { storage: store }).settings.token.value,
		).toBe("");

		await goToSettings();
		fireEvent.input(screen.getByLabelText("Token"), {
			target: { value: secret },
		});
		fireEvent.click(screen.getByLabelText("Remember it on this device"));
		cleanup();
		expect(
			openApp(await recordedHiper(), { storage: store }).settings.token.value,
		).toBe(secret);
	});

	it("is never in the answers or the form that are stored, or in an export", async () => {
		const { store, values } = memoryStorage();
		const app = openApp(await recordedHiper(), { storage: store });
		await checkHiper();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^Yes/ }),
		);
		app.settings.setToken(secret);
		app.settings.setRemember(true);
		const saved = JSON.parse(stored(values));
		expect(JSON.stringify(saved.answers)).not.toContain(secret);
		expect(JSON.stringify(saved.form)).not.toContain(secret);
		expect(app.exportData()).not.toContain(secret);
	});
});

describe("the rate limit", () => {
	it("asks for a check before it can say, then says what is left and when it resets", async () => {
		openApp(await recordedHiper());
		await checkHiper();
		await goToSettings();
		// The count is the lowest the recordings state for what the check asked: it opens the newest
		// commits only until the rule is met, so it never reaches the count of the last one.
		expect(document.body.textContent).toMatch(/54 of 60 left, resets at/);

		cleanup();
		openApp(await recordedHiper());
		await goToSettings();
		expect(document.body.textContent).toContain(
			"Run a check to see how many are left.",
		);
	});
});

describe("the theme", () => {
	it("sets the page's theme, and follows the system again when asked", async () => {
		const { store, values } = memoryStorage();
		openApp(await recordedHiper(), { storage: store });
		await goToSettings();
		fireEvent.click(screen.getByLabelText("Dark"));
		await waitFor(() =>
			expect(document.documentElement.dataset.theme).toBe("dark"),
		);
		expect(stored(values)).toContain('"theme":"dark"');
		fireEvent.click(screen.getByLabelText("Light"));
		await waitFor(() =>
			expect(document.documentElement.dataset.theme).toBe("light"),
		);
		fireEvent.click(screen.getByLabelText("Follow my system"));
		await waitFor(() =>
			expect(document.documentElement.dataset.theme).toBeUndefined(),
		);
	});

	it("is the theme chosen last time on a new visit", async () => {
		const { store } = memoryStorage();
		openApp(await recordedHiper(), { storage: store });
		await goToSettings();
		fireEvent.click(screen.getByLabelText("Dark"));
		cleanup();
		document.documentElement.removeAttribute("data-theme");
		openApp(await recordedHiper(), { storage: store });
		await waitFor(() =>
			expect(document.documentElement.dataset.theme).toBe("dark"),
		);
	});
});

describe("a reload", () => {
	it("restores the answers and the last project, and applies the answers to the next check", async () => {
		const { store } = memoryStorage();
		openApp(await recordedHiper(), { storage: store });
		await checkHiper();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^Yes/ }),
		);
		fireEvent.click(
			within(rowOf("PLAY-PUBLIC")).getByRole("button", { name: /^No\b/ }),
		);
		cleanup();

		openApp(await recordedHiper(), { storage: store });
		expect((screen.getByLabelText("Code URL") as HTMLInputElement).value).toBe(
			"https://github.com/pod4g/hiper",
		);
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(rowOf("PLAY-WORKS").textContent).toContain("Answered by you");
		expect(rowOf("PLAY-WORKS").textContent).toContain("Pass");
		expect(rowOf("PLAY-PUBLIC").textContent).toContain("Fail");
	});

	it("keeps another project's answers apart", async () => {
		const { store } = memoryStorage();
		openApp(await recordedHiper(), { storage: store });
		await checkHiper();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^Yes/ }),
		);
		cleanup();

		openApp(await recordedHiper(), { storage: store });
		fireEvent.input(screen.getByLabelText("Playable URL"), {
			target: { value: "https://www.npmjs.com/package/another" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(rowOf("PLAY-WORKS").textContent).toContain("Needs your answer");
	});
});

describe("storage that does not work", () => {
	it("breaks nothing: a check, answers, settings, export and clearing all still work", async () => {
		const app = openApp(await recordedHiper(), { storage: brokenStorage });
		await checkHiper();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^Yes/ }),
		);
		expect(rowOf("PLAY-WORKS").textContent).toContain("Answered by you");
		await goToSettings();
		fireEvent.click(screen.getByLabelText("Dark"));
		fireEvent.input(screen.getByLabelText("Token"), {
			target: { value: secret },
		});
		fireEvent.click(screen.getByLabelText("Remember it on this device"));
		expect(app.settings.token.value).toBe(secret);
		fireEvent.click(screen.getByRole("button", { name: "Clear everything" }));
		fireEvent.click(
			screen.getByRole("button", { name: "Yes, clear everything" }),
		);
		expect(app.settings.token.value).toBe("");
		expect(notice()).toBe("Everything this browser kept is cleared.");
	});

	it("also breaks nothing with no storage at all", async () => {
		const app = openApp(await recordedHiper());
		await checkHiper();
		app.check.answer("PLAY-WORKS", "yes");
		expect(app.check.answers.value).not.toEqual({});
	});
});

describe("export, import and clearing", () => {
	function captureDownload() {
		const blobs: Blob[] = [];
		const names: string[] = [];
		URL.createObjectURL = (blob: Blob | MediaSource) => {
			blobs.push(blob as Blob);
			return "blob:test";
		};
		URL.revokeObjectURL = () => undefined;
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			names.push(this.download);
		});
		return { blobs, names };
	}

	const chooseFile = (text: string) => {
		const input = screen.getByLabelText("Import answers") as HTMLInputElement;
		const file = new File([text], "answers.json", { type: "application/json" });
		Object.defineProperty(input, "files", {
			value: [file],
			configurable: true,
		});
		fireEvent.change(input);
	};

	it("exports the answers, and imports them into another browser", async () => {
		const first = openApp(await recordedHiper());
		await checkHiper();
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^No\b/ }),
		);
		const { blobs, names } = captureDownload();
		await goToSettings();
		fireEvent.click(screen.getByRole("button", { name: "Export answers" }));
		expect(names).toEqual(["shipshape-answers.json"]);
		const text = (await blobs[0]?.text()) ?? "";
		expect(JSON.parse(text).answers).toEqual(first.check.answers.value);
		cleanup();

		// Another browser: no answers yet; the file brings them.
		const second = openApp(await recordedHiper());
		await goToSettings();
		chooseFile(text);
		await waitFor(() =>
			expect(notice()).toBe("Imported the answers for 1 project."),
		);
		expect(second.check.answers.value).toEqual(first.check.answers.value);
	});

	it("says so when the file is not an export, and changes nothing", async () => {
		const app = openApp(await recordedHiper());
		await goToSettings();
		chooseFile("this is not JSON");
		await waitFor(() => expect(notice()).toContain("not a shipshape export"));
		expect(app.check.answers.value).toEqual({});
	});

	it("asks before it clears, and clears memory and storage when told to", async () => {
		const { store, values } = memoryStorage();
		const app = openApp(await recordedHiper(), { storage: store });
		await checkHiper();
		app.check.answer("PLAY-WORKS", "yes");
		await goToSettings();
		fireEvent.click(screen.getByRole("button", { name: "Clear everything" }));
		expect(screen.getByRole("alert").textContent).toContain(
			"This forgets your answers",
		);
		fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
		expect(app.check.answers.value).not.toEqual({});
		expect(values.has(storageKey)).toBe(true);

		fireEvent.click(screen.getByRole("button", { name: "Clear everything" }));
		fireEvent.click(
			screen.getByRole("button", { name: "Yes, clear everything" }),
		);
		expect(app.check.answers.value).toEqual({});
		expect(values.has(storageKey)).toBe(false);
		expect(app.check.state.value).toEqual({ status: "idle" });
	});
});
