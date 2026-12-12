import { describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import { loadChecks } from "../checks/registry.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { projectTypes } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import { checkSubmission } from "./check.ts";
import { buildReport } from "./report.ts";

const checks = await loadChecks(projectTypes);
const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

// The submissions are made up; what they point at is a recorded public repository, and the Playable
// URLs are recorded pages (fixtures/pages): npmjs.com's challenge page for hiper, a live site for the
// rest. hiper has no screenshot of its own, so the screenshot is a real image recorded from another
// repository (fixtures/images).
const hiper: Submission = {
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
	screenshotUrl:
		"https://raw.githubusercontent.com/Durburz/interphase/master/layout.png",
	description:
		"A command-line tool that measures how fast a web server answers.",
};

async function checkRecorded(slug: string, submission: Submission) {
	const transport = await loadFixtures([
		fixtureFolder(slug),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
	const checked = await checkSubmission(submission, transport, options);
	return { ...checked, transport };
}

describe("checkSubmission on a recorded repository", () => {
	it("gathers and runs, and the JSON report is the stored snapshot", async () => {
		const { report } = await checkRecorded("pod4g__hiper", hiper);
		await expect(`${JSON.stringify(report, null, 2)}\n`).toMatchFileSnapshot(
			"__snapshots__/hiper-report.json",
		);
	});

	it("lists exactly the rules that have no check, and there are none: the honesty gate has ended", async () => {
		const { report } = await checkRecorded("pod4g__hiper", hiper);
		const versionOne = rules.filter(
			(rule) =>
				rule.milestone === undefined && rule.implementedBy === undefined,
		);
		expect(report.notImplemented).toEqual(
			versionOne.map((rule) => rule.id).filter((id) => !checks.has(id)),
		);
		// Every rule of version 1 has a check, so nothing holds a verdict open for that reason.
		expect(report.notImplemented).toEqual([]);
		expect(report.open.some((r) => r.kind === "not-implemented")).toBe(false);
	});

	it("makes no request that was not recorded", async () => {
		const { transport } = await checkRecorded("pod4g__hiper", hiper);
		expect(transport.unrecorded).toEqual([]);
	});

	it("the same facts give a new report when an answer changes, with no new request", async () => {
		const { facts, transport } = await checkRecorded("pod4g__hiper", hiper);
		const before = transport.requested.length;
		const report = buildReport(facts, {}, options);
		expect(report.verdict).toBe("undecided");
		expect(transport.requested).toHaveLength(before);
	});

	it.each([
		["Durburz__interphase", "Durburz", "interphase", ["hardware"]],
		[
			"ramazancetinkaya__snake-game",
			"ramazancetinkaya",
			"snake-game",
			["game-web"],
		],
		["SydX-pages__tuido", "SydX-pages", "tuido", []],
	])(
		"%s: reads, detects %j, and has a field result for each of the four fields",
		async (slug, owner, name, types) => {
			const { report } = await checkRecorded(slug, {
				...hiper,
				codeUrl: `https://github.com/${owner}/${name}`,
				playableUrl: "https://ramazancetinkaya.github.io/snake-game/",
			});
			expect(report.types.chosen).toEqual(types);
			const fields = report.results.filter((r) =>
				r.ruleId.startsWith("FIELD-"),
			);
			expect(fields.map((r) => r.status)).toEqual([
				"pass",
				"pass",
				"pass",
				"pass",
			]);
			// A real failure (a stub README, say) is needs-changes; either way it is never ready yet.
			expect(report.verdict).not.toBe("ready");
			if (report.verdict === "undecided") {
				expect(report.open.some((r) => r.kind === "type-unknown")).toBe(
					types.length === 0,
				);
			}
		},
	);
});
