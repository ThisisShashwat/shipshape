// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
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
import { reviewComment } from "../report/comment.ts";
import { checkHiper, openApp, rowOf } from "./test-render.tsx";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

async function checkedApp() {
	const recorded = await loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
	const app = openApp(recorded);
	await checkHiper();
	return app;
}

const notice = () => document.querySelector(".notice")?.textContent;

describe("copying the review comment", () => {
	it("puts the comment of the report on the clipboard, from the button and from c", async () => {
		const app = await checkedApp();
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		const state = app.check.state.value;
		if (state.status !== "done") throw new Error("the check did not finish");

		fireEvent.click(
			screen.getByRole("button", { name: "Copy review comment" }),
		);
		await waitFor(() => expect(notice()).toBe("The review comment is copied."));
		expect(writeText).toHaveBeenLastCalledWith(reviewComment(state.report));
		expect(writeText.mock.calls[0]?.[0]).toContain(
			"Thanks for submitting your project!",
		);

		writeText.mockClear();
		fireEvent.keyDown(document.body, { key: "c" });
		await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
	});

	it("copies the comment with the answers given so far", async () => {
		const app = await checkedApp();
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		fireEvent.click(
			within(rowOf("PLAY-WORKS")).getByRole("button", { name: /^No\b/ }),
		);
		expect(app.check.answers.value).not.toEqual({});
		fireEvent.keyDown(document.body, { key: "c" });
		await waitFor(() => expect(writeText).toHaveBeenCalled());
		expect(writeText.mock.calls[0]?.[0]).toContain('The answer was "no" to:');
	});

	it("shows the comment to copy by hand when the browser allows no copying", async () => {
		await checkedApp();
		vi.stubGlobal("navigator", {
			clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
		});
		document.execCommand = vi.fn().mockReturnValue(false);
		fireEvent.click(
			screen.getByRole("button", { name: "Copy review comment" }),
		);
		const field = await screen.findByLabelText("Review comment");
		expect((field as HTMLTextAreaElement).value).toContain(
			"Thanks for submitting your project!",
		);
		expect(notice()).toContain("copy by hand");
	});
});

describe("copying the command line check", () => {
	it("puts the command shown in the banner on the clipboard", async () => {
		await checkedApp();
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		fireEvent.click(screen.getByRole("button", { name: "Copy the command" }));
		await screen.findByText("The command is copied.");
		expect(writeText).toHaveBeenCalledWith(
			document.querySelector(".command")?.textContent,
		);
		expect(writeText.mock.calls[0]?.[0]).toMatch(
			/^node dist-cli\/shipshape\.mjs check "https:\/\/github\.com\/pod4g\/hiper"/,
		);
	});

	it("says so when the browser allows no copying", async () => {
		await checkedApp();
		vi.stubGlobal("navigator", {});
		document.execCommand = vi.fn().mockReturnValue(false);
		fireEvent.click(screen.getByRole("button", { name: "Copy the command" }));
		await screen.findByText(/did not allow copying: select the command/);
	});
});

describe("downloading the report", () => {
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

	it("offers the JSON report under a name that says which project", async () => {
		const app = await checkedApp();
		const { blobs, names } = captureDownload();
		fireEvent.click(screen.getByRole("button", { name: "Download JSON" }));
		expect(names).toEqual(["shipshape-github-com-pod4g-hiper.json"]);
		const report = JSON.parse((await blobs[0]?.text()) ?? "");
		expect(report.schemaVersion).toBe(1);
		const state = app.check.state.value;
		expect(report.verdict).toBe(
			state.status === "done" && state.report.verdict,
		);
		expect(notice()).toContain("shipshape-github-com-pod4g-hiper.json");
	});

	it("never holds the token", async () => {
		const app = await checkedApp();
		app.settings.setToken("ghp_secret_token_value");
		app.settings.setRemember(true);
		const { blobs } = captureDownload();
		fireEvent.click(screen.getByRole("button", { name: "Download JSON" }));
		expect(await blobs[0]?.text()).not.toContain("ghp_secret_token_value");
	});
});
