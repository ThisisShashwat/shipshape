import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { type CheckForm, checkProject, submissionOf } from "./check-run.ts";

const form = (more: Partial<CheckForm> = {}): CheckForm => ({
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
	screenshotUrl: "",
	description: "",
	type: "",
	...more,
});

describe("submissionOf", () => {
	it("trims the addresses and leaves out what was not typed", () => {
		expect(
			submissionOf(
				form({ codeUrl: "  https://github.com/o/r \n", playableUrl: " " }),
			),
		).toEqual({ codeUrl: "https://github.com/o/r", playableUrl: "" });
	});

	it("keeps the screenshot, the description and the chosen type when given", () => {
		expect(
			submissionOf(
				form({
					screenshotUrl: " https://example.com/s.png ",
					description: "  A tool.  ",
					type: "cli",
				}),
			),
		).toEqual({
			codeUrl: "https://github.com/pod4g/hiper",
			playableUrl: "https://www.npmjs.com/package/hiper",
			screenshotUrl: "https://example.com/s.png",
			description: "A tool.",
			types: ["cli"],
		});
	});
});

describe("checkProject", () => {
	const now = () => new Date("2026-12-12T12:00:00Z");

	it("gives the submission, the report and the facts of a finished check", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const state = await checkProject(form(), transport, { now });
		expect(state.status).toBe("done");
		if (state.status !== "done") return;
		expect(state.submission.codeUrl).toBe("https://github.com/pod4g/hiper");
		expect(state.report.verdict).toBeDefined();
		expect(state.report.generatedAt).toBe("2026-12-12T12:00:00.000Z");
		expect(state.facts.repo?.ok).toBe(true);
	});

	it("says what went wrong when something unforeseen breaks, instead of rejecting", async () => {
		const transport = await loadFixtures([fixtureFolder("pod4g__hiper")]);
		const state = await checkProject(form(), transport, {
			now: () => {
				throw new Error("the clock broke");
			},
		});
		expect(state).toEqual({
			status: "failed",
			message: "the clock broke",
		});
	});
});
