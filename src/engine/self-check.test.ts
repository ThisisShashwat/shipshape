import { beforeAll, describe, expect, it } from "vitest";
import { rules } from "../catalogue/index.ts";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { checkSubmission } from "./check.ts";
import type { Answers } from "./run.ts";

// shipshape checked by shipshape: the recording of this project's own repository
// (fixtures/ThisisShashwat__shipshape, taken from the published copy), its recorded demo page, and
// the submission its maker would send. Anything this finds is a finding about the project: fix the
// project, never this test. The answers are the maker's, written here: every assisted question
// is answered "yes", which is true of this project (its code is all in the one repository, it has
// a history of many commits, the demo opens for anyone and works as described, and it is original
// and not paid work, schoolwork or an entry to another hackathon).
//
// The recording was taken before the README had a picture and before there was a screenshot to
// give, so it still shows those two gaps. When it is taken again from a copy that holds
// docs/screenshot.png, record the screenshot with `node scripts/record-images.ts`, add it to the
// submission below, and the expected findings shrink to `LIC-PRESENT` alone (a license is
// recommended, never required, and none has been chosen) with the verdict `ready`.

const submission: Submission = {
	codeUrl: "https://github.com/ThisisShashwat/shipshape",
	playableUrl: "https://thisisshashwat.github.io/shipshape/",
	description:
		"Checks whether a project is ready to ship to a Hack Club YSWS program, and says exactly what to fix.",
};

const makersAnswers: Answers = Object.fromEntries(
	rules
		.filter((rule) => rule.mode === "assisted")
		.map((rule) => [rule.id, "yes"]),
);

/** What the recording of the published copy still shows, by rule id. */
const expectedFindings = {
	"FIELD-SHOT": "fail",
	"README-IMAGE": "warn",
	"LIC-PRESENT": "warn",
};

describe("shipshape checks its own repository", () => {
	let report: Report;
	let unrecorded: string[];

	beforeAll(async () => {
		const transport = await loadFixtures([
			fixtureFolder("ThisisShashwat__shipshape"),
			pagesFolder,
			registriesFolder,
		]);
		({ report } = await checkSubmission(submission, transport, {
			toolVersion: "0.0.0-test",
			now: () => new Date("2026-12-12T12:00:00Z"),
			answers: makersAnswers,
		}));
		unrecorded = transport.unrecorded;
	});

	it("asks for nothing that was not recorded", () => {
		expect(unrecorded).toEqual([]);
	});

	it("finds a web app", () => {
		expect(report.types.detected).toEqual(["web-app"]);
		expect(report.types.overridden).toBe(false);
	});

	it("leaves no question open and no rule unread", () => {
		expect(report.counts.review).toBe(0);
		expect(report.notChecked).toEqual([]);
		expect(report.notImplemented).toEqual([]);
		expect(report.open).toEqual([]);
	});

	it("finds only what the recording shows: no screenshot, no picture in the README, no license", () => {
		const findings = Object.fromEntries(
			report.results
				.filter((result) => ["fail", "warn"].includes(result.status))
				.map((result) => [result.ruleId, result.status]),
		);
		expect(findings).toEqual(expectedFindings);
		expect(report.verdict).toBe("needs-changes");
	});

	it("reports no license as a recommendation, never a failure", () => {
		const license = report.results.find(
			(result) => result.ruleId === "LIC-PRESENT",
		);
		expect(license?.status).toBe("warn");
	});
});
