// Recorded: the starting README for real public repositories (fixtures/*), read through the same
// client and engine a person's check uses. No Playable URL is given, so no site is asked.
import { describe, expect, it } from "vitest";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";
import { readmeSkeleton } from "./skeleton.ts";

async function skeletonOf(slug: string) {
	const [owner, repo] = slug.split("__");
	const transport = await loadFixture(fixtureFolder(slug));
	const { facts, report } = await checkSubmission(
		{ codeUrl: `https://github.com/${owner}/${repo}`, playableUrl: "" },
		transport,
		{ toolVersion: "t", now: () => new Date("2026-12-12T12:00:00Z") },
	);
	return { skeleton: await readmeSkeleton(facts, report.results), report };
}

const headings = (skeleton: string | undefined) =>
	(skeleton ?? "")
		.split("\n")
		.filter((line) => /^(#|!\[)/.test(line))
		.map((line) => (line.startsWith("![") ? "picture" : line));

describe("readmeSkeleton on recorded repositories", () => {
	it("a README that says nothing of what, how or with what gets every part it lacks", async () => {
		const { skeleton } = await skeletonOf("FIXITPIXEL__Trendify");
		expect(headings(skeleton)).toEqual([
			"# Trendify",
			"picture",
			"## Built with",
			"## Setup",
			"## Run",
		]);
		expect(skeleton).toContain(
			"[One or two sentences: what Trendify is and what it is for]",
		);
	});

	it("a README that is only too short for what it holds gets the parts that are missing", async () => {
		const { skeleton } = await skeletonOf("SydX-pages__tuido");
		expect(headings(skeleton)).toEqual(["# tuido", "picture", "## Setup"]);
	});

	it("a README that shows no picture and names too few of its technologies gets those two parts, the list with the project's own packages", async () => {
		const { skeleton } = await skeletonOf("pod4g__hiper");
		expect(headings(skeleton)).toEqual(["picture", "## Built with"]);
		expect(skeleton).toMatch(/- JavaScript\n/);
		expect(skeleton).toContain("- Packages: ");
	});

	it("a README with only a picture missing gets the picture line and nothing else", async () => {
		const { skeleton } = await skeletonOf("ramazancetinkaya__snake-game");
		expect(headings(skeleton)).toEqual(["picture"]);
	});

	it.each(["draarivpatel-ui__hackpad", "Durburz__interphase"])(
		"%s passes every README rule, so it gets only a table for the bill of materials when a rule about that failed",
		async (slug) => {
			const { skeleton, report } = await skeletonOf(slug);
			const failed = (prefix: string) =>
				report.results.filter(
					(r) =>
						r.ruleId.startsWith(prefix) && ["fail", "warn"].includes(r.status),
				);
			expect(failed("README-")).toEqual([]);
			const bomFailed = failed("HW-BOM").length > 0;
			expect(headings(skeleton)).toEqual(
				bomFailed ? ["## Bill of materials"] : [],
			);
			expect(skeleton === undefined).toBe(!bomFailed);
		},
	);
});
