import { describe, expect, it } from "vitest";
import type { Submission } from "../model/submission.ts";
import { formLink, submissionFromHash } from "./form-link.ts";

const base = "https://example.github.io/shipshape/";
const full: Submission = {
	codeUrl: "https://github.com/o/r",
	playableUrl: "https://o.github.io/r/",
	screenshotUrl: "https://example.com/shot.png",
	description: "A to-do list & a timer: it's small.",
	types: ["web-app"],
};
const onlyCode: Submission = {
	codeUrl: "https://github.com/o/r",
	playableUrl: "",
};

describe("formLink", () => {
	it("holds every field of the submission after the Check page's hash", () => {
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
		expect(formLink(onlyCode, base)).toBe(
			`${base}#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fr`,
		);
	});

	it("keeps a project type only when exactly one was given, as the form's selector does", () => {
		expect(formLink({ ...onlyCode, types: ["cli", "library"] }, base)).toBe(
			formLink(onlyCode, base),
		);
		expect(formLink({ ...onlyCode, types: [] }, base)).toBe(
			formLink(onlyCode, base),
		);
	});

	it("never holds anything but the project's addresses, description and type", () => {
		const link = formLink(
			{ ...full, previousSubmissionDate: "2026-12-01" },
			base,
		);
		expect([
			...new URL(link.replace("#/check?", "?")).searchParams.keys(),
		]).toEqual(["code", "play", "shot", "about", "type"]);
	});

	it("cuts a field at its limit, so a link stays a link", () => {
		const link = formLink({ ...onlyCode, description: "x".repeat(5000) }, base);
		expect(
			submissionFromHash(link.slice(base.length))?.description,
		).toHaveLength(1000);
	});
});

describe("submissionFromHash", () => {
	it("gives back the submission that formLink wrote, whatever the characters in it", () => {
		const link = formLink(full, base);
		expect(submissionFromHash(link.slice(base.length))).toEqual(full);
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
			expect(submissionFromHash(hash), hash).toBeUndefined();
		}
	});

	it("is not a link when it holds none of the fields, or only a type", () => {
		expect(submissionFromHash("#/check?type=cli")).toBeUndefined();
		expect(submissionFromHash("#/check?other=1&code=")).toBeUndefined();
	});

	it("leaves out the fields it does not hold, never filling them from an earlier form", () => {
		expect(
			submissionFromHash("#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fr"),
		).toEqual(onlyCode);
	});

	it("ignores a type that is not a project type, and a key it does not know", () => {
		expect(
			submissionFromHash(
				"#/check?code=https%3A%2F%2Fgithub.com%2Fo%2Fr&type=spaceship&token=ghp_x&run=1",
			),
		).toEqual(onlyCode);
	});

	it("trims the fields", () => {
		expect(
			submissionFromHash("#/check?code=%20https%3A%2F%2Fgithub.com%2Fo%2Fr%20")
				?.codeUrl,
		).toBe("https://github.com/o/r");
	});
});
