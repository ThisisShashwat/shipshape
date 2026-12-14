import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type {
	GetResult,
	ImageResult,
	ProbeResult,
	Transport,
} from "../fetch/transport.ts";
import { projectTypes } from "../model/project-type.ts";
import { checkSubmission } from "./check.ts";

// Recorded repositories of different kinds: a command line tool, a library, a web app, and a
// hardware project. Every project type is chosen for each one in turn, including the ones that do
// not fit, since a person may choose any type and the engine must answer for all of them.
const slugs = [
	"pod4g__hiper",
	"ednanf__react-swiftstacks",
	"SydX-pages__tuido",
	"draarivpatel-ui__hackpad",
];

const notRecorded = {
	reason: "network",
	detail: "not recorded in the fixture",
} as const;

/**
 * The recorded answers, with an address nobody recorded answered as a failed connection, as a real
 * transport would (a FixtureTransport throws instead, so that a test that asks for too much fails).
 * A type that reads files the fixture lacks gets unavailable facts, which the rules must handle.
 */
function forgiving(inner: Transport): Transport {
	return {
		kind: inner.kind,
		get: (url, options) =>
			inner
				.get(url, options)
				.catch((): GetResult => ({ readable: false, why: notRecorded })),
		probe: (url, options) =>
			inner.probe(url, options).catch(
				(): ProbeResult => ({
					readable: false,
					why: notRecorded,
					answered: false,
				}),
			),
		loadImage: (url, options) =>
			inner
				.loadImage(url, options)
				.catch((): ImageResult => ({ kind: "failed", why: notRecorded })),
	};
}

const statuses = ["pass", "fail", "warn", "review", "na"];
const verdicts = ["ready", "needs-changes", "not-eligible", "undecided"];

describe("every project type chosen for a recorded repository", () => {
	for (const slug of slugs) {
		it(`${slug}: the engine answers for all ${projectTypes.length} types, with evidence for every result`, async () => {
			const [owner, repo] = slug.split("__");
			for (const type of projectTypes) {
				const transport = forgiving(
					await loadFixtures([
						fixtureFolder(slug),
						pagesFolder,
						registriesFolder,
					]),
				);
				const { report } = await checkSubmission(
					{
						codeUrl: `https://github.com/${owner}/${repo}`,
						playableUrl: "",
						types: [type],
					},
					transport,
					{ toolVersion: "test", now: () => new Date("2026-12-12T12:00:00Z") },
				);
				const where = `${slug} as ${type}`;
				expect(verdicts, where).toContain(report.verdict);
				expect(report.types.chosen, where).toEqual([type]);
				for (const result of report.results) {
					expect(statuses, `${where}: ${result.ruleId}`).toContain(
						result.status,
					);
					expect(
						result.evidence.length,
						`${where}: ${result.ruleId} has no evidence`,
					).toBeGreaterThan(0);
				}
				const counted = Object.values(report.counts).reduce((a, b) => a + b, 0);
				expect(counted, where).toBe(report.results.length);
				expect(report.notImplemented, where).toEqual([]);
			}
			// seventeen whole checks in one test: about four seconds on a quiet machine, ten on a busy one
		}, 60_000);
	}
});
