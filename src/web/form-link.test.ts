import { describe, expect, it } from "vitest";
import { emptyForm } from "./check-run.ts";
import { formFromHash, formLink } from "./form-link.ts";

const base = "https://example.github.io/shipshape/";
const full = {
	codeUrl: "https://github.com/o/r",
	playableUrl: "https://o.github.io/r/",
	screenshotUrl: "https://example.com/shot.png",
	description: "A to-do list & a timer: it's small.",
	type: "web-app" as const,
};

describe("formLink", () => {
	it("holds every field of the form after the Check page's hash", () => {
		const link = formLink(full, base);
		expect(link.startsWith(`${base}#/check?`)).toBe(true);
		const query = new URL(link.replace("#/check?", "?")).searchParams;
		expect(query.get("code")).toBe(full.codeUrl);
		expect(query.get("play")).toBe(full.playableUrl);
		expect(query.get("shot")).toBe(full.screenshotUrl);
		expect(query.get("about")).toBe(full.description);
		expect(query.get("type")).toBe("web-app");
	});

	it("leaves out empty fields", () => {
		expect(
			formLink({ ...emptyForm, codeUrl: "https://github.com/o/r" }, base),
		).toBe(`${base}#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fr`);
	});

	it("cuts a field at its limit, so a link stays a link", () => {
		const link = formLink(
			{ ...emptyForm, description: "x".repeat(5000) },
			base,
		);
		expect(formFromHash(link.slice(base.length))?.description).toHaveLength(
			1000,
		);
	});
});

describe("formFromHash", () => {
	it("gives back the form that formLink wrote, whatever the characters in it", () => {
		const link = formLink(full, base);
		expect(formFromHash(link.slice(base.length))).toEqual(full);
	});

	it("is not a link for any other hash", () => {
		for (const hash of [
			"",
			"#",
			"#/check",
			"#/check?",
			"#/queue?code=https://github.com/o/r",
			"#/settings",
			"code=x",
		]) {
			expect(formFromHash(hash), hash).toBeUndefined();
		}
	});

	it("is not a link when it holds none of the fields, or only a type", () => {
		expect(formFromHash("#/check?type=cli")).toBeUndefined();
		expect(formFromHash("#/check?other=1&code=")).toBeUndefined();
	});

	it("fills the fields it does not hold with nothing, never with an earlier form", () => {
		expect(
			formFromHash("#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fr"),
		).toEqual({
			...emptyForm,
			codeUrl: "https://github.com/o/r",
		});
	});

	it("ignores a type that is not a project type, and a key it does not know", () => {
		expect(
			formFromHash(
				"#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fr&type=spaceship&token=ghp_x&run=1",
			),
		).toEqual({ ...emptyForm, codeUrl: "https://github.com/o/r" });
	});

	it("trims the fields", () => {
		expect(
			formFromHash("#/check?code=%20https%3A%2F%2Fgithub.com%2Fo%2Fr%20")
				?.codeUrl,
		).toBe("https://github.com/o/r");
	});
});
