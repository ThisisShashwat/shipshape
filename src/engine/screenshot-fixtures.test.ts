// The screenshot rules on real images (fixtures/images) of a recorded repository, through gather and run.
import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
} from "../fetch/fixture-disk.ts";
import type { Submission } from "../model/submission.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

const raw = "https://raw.githubusercontent.com/Durburz/interphase/master";

async function shotResults(screenshotUrl: string) {
	const transport = await loadFixtures([
		fixtureFolder("Durburz__interphase"),
		pagesFolder,
		imagesFolder,
	]);
	const submission: Submission = {
		codeUrl: "https://github.com/Durburz/interphase",
		playableUrl: "https://ramazancetinkaya.github.io/snake-game/",
		screenshotUrl,
		description: "A split ergonomic keyboard designed in KiCad.",
	};
	const { report } = await checkSubmission(submission, transport, options);
	return {
		results: report.results.filter((result) =>
			result.ruleId.startsWith("SHOT-"),
		),
		transport,
	};
}

const statusOf = (results: { ruleId: string; status: string }[]) =>
	Object.fromEntries(results.map((result) => [result.ruleId, result.status]));

describe("the screenshot rules on a recorded repository's own images", () => {
	it("pass for its PNG, ask the one question, and read the file once", async () => {
		const { results, transport } = await shotResults(`${raw}/layout.png`);
		expect(statusOf(results)).toEqual({
			"SHOT-IMAGE-TYPE": "pass",
			"SHOT-STATIC": "pass",
			"SHOT-LOADS": "pass",
			"SHOT-STABLE": "pass",
			"SHOT-SIZE": "pass",
			"SHOT-REPRESENTS": "review",
		});
		expect(transport.requested.filter((url) => url.endsWith(".png"))).toEqual([
			`${raw}/layout.png`,
		]);
		const stable = results.find((result) => result.ruleId === "SHOT-STABLE");
		expect(stable?.summary).toContain("own repository");
		const loads = results.find((result) => result.ruleId === "SHOT-LOADS");
		expect(
			loads?.evidence.find((e) => e.label === "What the file is")?.value,
		).toBe("a PNG image, 300 × 278 pixels");
	});

	it("pass for its JPEG photo of the build", async () => {
		const { results } = await shotResults(`${raw}/yt2j71jr8lw01.jpg`);
		expect(statusOf(results)).toMatchObject({
			"SHOT-IMAGE-TYPE": "pass",
			"SHOT-STATIC": "pass",
			"SHOT-LOADS": "pass",
			"SHOT-SIZE": "pass",
		});
		const size = results.find((result) => result.ruleId === "SHOT-SIZE");
		expect(size?.summary).toContain("960 × 421");
	});
});
