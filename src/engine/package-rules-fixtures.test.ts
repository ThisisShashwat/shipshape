// The package, command and library rules on recorded repositories and recorded registry answers,
// through gather and run.
import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};
const screenshot =
	"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png";

async function resultsFor(
	slug: string,
	playableUrl: string,
	ids: string[],
): Promise<
	Record<string, { status: string; summary: string; evidence: string[] }>
> {
	const transport = await loadFixtures([
		fixtureFolder(slug),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
	const { report } = await checkSubmission(
		{
			codeUrl: `https://github.com/${slug.replace("__", "/")}`,
			playableUrl,
			screenshotUrl: screenshot,
			description: "A recorded project.",
		},
		transport,
		options,
	);
	expect(transport.unrecorded).toEqual([]);
	return Object.fromEntries(
		report.results
			.filter((result) => ids.includes(result.ruleId))
			.map((result) => [
				result.ruleId,
				{
					status: result.status,
					summary: result.summary,
					evidence: result.evidence.map((item) => item.value),
				},
			]),
	);
}

describe("the package rules on a recorded command-line tool and its recorded npm answer", () => {
	it("passes the release, existence, link and command rules, and leaves the library rules out", async () => {
		const results = await resultsFor(
			"pod4g__hiper",
			"https://www.npmjs.com/package/hiper",
			["CLI-RELEASE", "PKG-EXISTS", "PKG-LINKED", "CLI-ENTRY", "LIB-RELEASE"],
		);
		expect(
			Object.fromEntries(
				Object.entries(results).map(([id, found]) => [id, found.status]),
			),
		).toEqual({
			"CLI-RELEASE": "pass",
			"PKG-EXISTS": "pass",
			"PKG-LINKED": "pass",
			"CLI-ENTRY": "pass",
			"LIB-RELEASE": "na",
		});
		expect(results["PKG-LINKED"]?.evidence).toEqual([
			"https://github.com/pod4g/hiper",
			"homepage: https://github.com/pod4g/hiper",
		]);
	});
});

describe("LIB-DOCS on a recorded library", () => {
	it("reads the names its barrel file re-exports and asks whether the README covers them", async () => {
		const results = await resultsFor("ednanf__react-swiftstacks", "", [
			"LIB-DOCS",
		]);
		const found = results["LIB-DOCS"];
		expect(found?.status).toBe("review");
		expect(found?.summary).toMatch(/^Do the docs cover all/);
		expect(found?.evidence[0]).toBe(
			"3 names in src/index.ts; src/VStack.tsx; src/HStack.tsx; and 1 more: all appear in the README",
		);
	});
});
