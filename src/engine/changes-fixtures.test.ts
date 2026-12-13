// Recorded: the files of the newest commits of real public repositories (fixtures/*/13-commit-*), read
// through the same client and engine a person's check uses. No Playable URL is given, so no site is asked.
import { describe, expect, it } from "vitest";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import type { Facts } from "../model/facts.ts";
import type { Result } from "../model/outcome.ts";
import { checkSubmission } from "./check.ts";
import { gather } from "./gather.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

async function checkRecorded(slug: string, previousSubmissionDate?: string) {
	const transport = await loadFixture(fixtureFolder(slug));
	const [owner, repo] = slug.split("__");
	const { facts, report } = await checkSubmission(
		{
			codeUrl: `https://github.com/${owner}/${repo}`,
			playableUrl: "",
			...(previousSubmissionDate ? { previousSubmissionDate } : {}),
		},
		transport,
		options,
	);
	const result = (id: string): Result => {
		const found = report.results.find((one) => one.ruleId === id);
		if (!found) throw new Error(`no result for ${id}`);
		return found;
	};
	return { facts, report, result, transport };
}

const evidence = (result: Result, label: string) =>
	result.evidence.find((item) => item.label === label)?.value;

describe("DUP-UPDATE-NEW-WORK on recorded repositories", () => {
	it("an update that only added a picture and edited the README says so plainly", async () => {
		const { facts, result, transport } = await checkRecorded(
			"Durburz__interphase",
			"2018-06-01",
		);
		expect(transport.unrecorded).toEqual([]);
		expect(facts.since).toMatchObject({
			ok: true,
			value: {
				cut: "2018-06-01T23:59:59Z",
				noEarlierCommit: false,
				commits: 2,
				subjects: ["add picture", "Update README.md"],
			},
		});
		const rule = result("DUP-UPDATE-NEW-WORK");
		expect(rule.status).toBe("review");
		expect(rule.summary).toContain(
			"Since then: 2 commits changed 2 files, only README, documentation, pictures or lockfiles.",
		);
		expect(evidence(rule, "Commits since the earlier date")).toBe(
			"2 commits after 2018-06-01, from 2022-06-08 to 2023-02-16",
		);
		expect(evidence(rule, "Files changed since the earlier date")).toBe(
			"2 files (4 lines added, 0 removed): only README or documentation and pictures",
		);
		expect(evidence(rule, "The changed files")).toBe(
			"README.md (+4 -0)\nyt2j71jr8lw01.jpg (+0 -0)",
		);
	});

	it("the merge of a README pull request is one commit and GitHub lists no changed file", async () => {
		const { result } = await checkRecorded("pod4g__hiper", "2019-11-05");
		const rule = result("DUP-UPDATE-NEW-WORK");
		expect(rule.summary).toContain(
			"Since then: 1 commit, with no files listed as changed.",
		);
		expect(evidence(rule, "Files changed since the earlier date")).toBe("none");
	});
});

describe("HIST-SIGNIFICANT on recorded repositories", () => {
	it("a macropad with six commits: three change the project, three only its README and notes", async () => {
		const { facts, result, transport } = await checkRecorded(
			"draarivpatel-ui__hackpad",
		);
		expect(facts.changes?.ok && facts.changes.value).toMatchObject({
			asked: 6,
		});
		expect(facts.changes?.ok && facts.changes.value.read).toHaveLength(6);
		expect(transport.unrecorded).toEqual([]);
		const rule = result("HIST-SIGNIFICANT");
		expect(rule.status).toBe("pass");
		expect(rule.summary).toBe(
			"3 of the newest 6 commits change the project (at least 5 lines of its own files each).",
		);
		expect(
			evidence(
				rule,
				"Commits of only README, documentation, pictures or lockfiles",
			),
		).toBe("3");
		const each = evidence(rule, "Each commit")?.split("\n") ?? [];
		expect(each).toHaveLength(6);
		expect(each.find((line) => line.includes("Point project links"))).toMatch(
			/: only README or documentation$/,
		);
	});

	it("is read once: a second check of the same project with another type asks for no commit again", async () => {
		const first = await checkRecorded("draarivpatel-ui__hackpad");
		const transport = await loadFixture(
			fixtureFolder("draarivpatel-ui__hackpad"),
		);
		const again = await gather(
			{
				codeUrl: "https://github.com/draarivpatel-ui/hackpad",
				playableUrl: "",
				types: ["web-app"],
			},
			transport,
			{ previous: first.facts },
		);
		expect(again.changes).toEqual(first.facts.changes);
		expect(
			transport.requested.filter((url) => url.includes("/commits")),
		).toEqual([]);
	});

	it("is read again when the rate limit cut the earlier read short", async () => {
		const first = await checkRecorded("draarivpatel-ui__hackpad");
		if (!first.facts.changes?.ok) throw new Error("the files were not read");
		const cut: Facts = {
			...first.facts,
			changes: {
				...first.facts.changes,
				value: {
					...first.facts.changes.value,
					read: first.facts.changes.value.read.slice(0, 2),
					stopped: { reason: "rate-limited" },
				},
			},
		};
		const transport = await loadFixture(
			fixtureFolder("draarivpatel-ui__hackpad"),
		);
		const again = await gather(first.facts.submission, transport, {
			previous: cut,
		});
		expect(again.changes?.ok && again.changes.value.read).toHaveLength(6);
		expect(again.changes?.ok && again.changes.value.stopped).toBeUndefined();
	});

	it("a repository whose three commits are an upload, a one-line file and a license: a warning", async () => {
		const { result } = await checkRecorded("FIXITPIXEL__Trendify");
		const rule = result("HIST-SIGNIFICANT");
		expect(rule.status).toBe("warn");
		expect(rule.summary).toMatch(/^Only 1 of the newest 3 commits change/);
		expect(evidence(rule, "Small edits to the project's files")).toBe("1");
	});
});
