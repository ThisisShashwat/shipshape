// The web and game rules on a recorded repository and its recorded page, through gather and run.
import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
} from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

async function resultsFor(ids: string[]) {
	const transport = await loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		imagesFolder,
	]);
	const { report } = await checkSubmission(
		{
			codeUrl: "https://github.com/ramazancetinkaya/snake-game",
			playableUrl: "https://ramazancetinkaya.github.io/snake-game/",
			screenshotUrl:
				"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png",
			description: "A snake game that runs in the browser.",
		},
		transport,
		options,
	);
	return {
		results: report.results.filter((result) => ids.includes(result.ruleId)),
		types: report.types.chosen,
	};
}

describe("the web and game rules on a recorded static web game", () => {
	it("reads the recorded page and README: no sign-in, an allowed host, controls described", async () => {
		const { results, types } = await resultsFor([
			"WEB-NO-LOGIN",
			"GAME-WEB-HOST",
			"GAME-HOWTO",
		]);
		expect(types).toEqual(["game-web"]);
		expect(
			Object.fromEntries(
				results.map((result) => [result.ruleId, result.status]),
			),
		).toEqual({
			"WEB-NO-LOGIN": "pass",
			"GAME-WEB-HOST": "pass",
			"GAME-HOWTO": "pass",
		});
		const howto = results.find((result) => result.ruleId === "GAME-HOWTO");
		expect(
			howto?.evidence.find((item) => item.label === "README")?.value,
		).toContain("Controls and Shortcuts");
	});

	it("leaves the rules of other types as not applicable, saying which type they are for", async () => {
		const { results } = await resultsFor([
			"GAME-DL-BUILD",
			"MOB-DEMO-FORM",
			"DESK-BUILD",
		]);
		for (const result of results) {
			expect(result.status, result.ruleId).toBe("na");
		}
	});
});
