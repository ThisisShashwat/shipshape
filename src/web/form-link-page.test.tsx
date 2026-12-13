// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { submissionFromHash } from "../report/form-link.ts";
import { checkHiper, openApp } from "./test-render.tsx";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const recorded = () =>
	loadFixtures([fixtureFolder("pod4g__hiper"), pagesFolder, registriesFolder]);

const field = (label: string) =>
	(screen.getByLabelText(label) as HTMLInputElement).value;

const hiperLink =
	"#/check?code=https%3A%2F%2Fgithub.com%2Fpod4g%2Fhiper&play=https%3A%2F%2Fwww.npmjs.com%2Fpackage%2Fhiper";

describe("a link that fills the form", () => {
	it("fills the form when the page opens on it, and checks nothing", async () => {
		location.hash = `${hiperLink}&type=cli`;
		const app = openApp(await recorded());
		await waitFor(() =>
			expect(field("Code URL")).toBe("https://github.com/pod4g/hiper"),
		);
		expect(field("Playable URL")).toBe("https://www.npmjs.com/package/hiper");
		expect(
			(screen.getByLabelText(/project type/i) as HTMLSelectElement).value,
		).toBe("cli");
		expect(app.check.state.value).toEqual({ status: "idle" });
		expect(screen.queryByRole("heading", { name: /^Verdict:/ })).toBeNull();
		expect(document.querySelector(".progress")?.textContent).toContain(
			"filled in from a link",
		);
	});

	it("is checked only when the person presses Check", async () => {
		location.hash = hiperLink;
		const app = openApp(await recorded());
		await waitFor(() =>
			expect(app.check.form.value.codeUrl).toBe(
				"https://github.com/pod4g/hiper",
			),
		);
		fireEvent.click(screen.getByRole("button", { name: "Check" }));
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(document.querySelector(".progress")?.textContent).toBe("");
	});

	it("takes the report of another project off when a link for a new one is opened", async () => {
		const app = openApp(await recorded());
		await checkHiper();
		location.hash = "#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fother";
		fireEvent(window, new HashChangeEvent("hashchange"));
		await waitFor(() =>
			expect(app.check.form.value.codeUrl).toBe("https://github.com/o/other"),
		);
		expect(app.check.form.value.playableUrl).toBe("");
		expect(app.check.state.value).toEqual({ status: "idle" });
		expect(screen.queryByRole("heading", { name: /^Verdict:/ })).toBeNull();
	});

	it("leaves the form alone for a hash that holds no project", async () => {
		location.hash = "#/check?type=cli";
		const app = openApp(await recorded());
		expect(field("Code URL")).toBe("");
		expect(app.check.state.value).toEqual({ status: "idle" });
	});
});

describe("copying a link to the check", () => {
	it("puts a link on the clipboard that fills the form with the project that was checked", async () => {
		openApp(await recorded());
		await checkHiper();
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		fireEvent.click(
			screen.getByRole("button", { name: "Copy link to this check" }),
		);
		await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
		const link = String(writeText.mock.calls[0]?.[0]);
		expect(submissionFromHash(link.slice(link.indexOf("#")))).toMatchObject({
			codeUrl: "https://github.com/pod4g/hiper",
			playableUrl: "https://www.npmjs.com/package/hiper",
		});
		expect(document.querySelector(".notice")?.textContent).toContain(
			"The link is copied",
		);
	});

	it("is the project that was checked, not a form edited since", async () => {
		openApp(await recorded());
		await checkHiper();
		fireEvent.input(screen.getByLabelText("Code URL"), {
			target: { value: "https://github.com/o/edited" },
		});
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		fireEvent.click(
			screen.getByRole("button", { name: "Copy link to this check" }),
		);
		await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
		expect(String(writeText.mock.calls[0]?.[0])).toContain("pod4g%2Fhiper");
	});

	it("shows the link to copy by hand when the browser allows no copying", async () => {
		openApp(await recorded());
		await checkHiper();
		vi.stubGlobal("navigator", {
			clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
		});
		fireEvent.click(
			screen.getByRole("button", { name: "Copy link to this check" }),
		);
		const box = (await screen.findByLabelText("Link")) as HTMLTextAreaElement;
		expect(box.value).toContain("#/check?code=");
	});
});
