// Recorded: a real public GitLab project (fixtures/gitlab.com__*), read through the same client and
// engine a person's check uses. No Playable URL is given, so no site but gitlab.com is asked.
import { describe, expect, it } from "vitest";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-13T12:00:00Z"),
};

async function checkRecorded(slug: string, codeUrl: string, playableUrl = "") {
	const transport = await loadFixture(fixtureFolder(slug));
	if (playableUrl !== "") {
		// The page of the Playable URL was not recorded: its site is unreachable, which these tests do not look at.
		const unreachable = {
			readable: false as const,
			why: { reason: "network" as const, detail: "not recorded" },
		};
		const get = transport.get.bind(transport);
		transport.probe = async () => ({ ...unreachable, answered: false });
		transport.get = async (address, getOptions) =>
			address.startsWith("https://gitlab.com/api/v4/")
				? get(address, getOptions)
				: unreachable;
	}
	const { facts, report } = await checkSubmission(
		{ codeUrl, playableUrl },
		transport,
		options,
	);
	const result = (id: string) => {
		const found = report.results.find((one) => one.ruleId === id);
		if (!found) throw new Error(`no result for ${id}`);
		return found;
	};
	return { facts, report, result, transport };
}

describe("a recorded project on GitLab", () => {
	const slug = "gitlab.com__BENDER_5000__wp-posts-export";
	const url = "https://gitlab.com/BENDER_5000/wp-posts-export";

	it("is read from gitlab.com's API alone, with no request left unrecorded", async () => {
		const { facts, transport } = await checkRecorded(slug, url);
		expect(transport.unrecorded).toEqual([]);
		expect(
			transport.requested.every((u) =>
				u.startsWith("https://gitlab.com/api/v4/"),
			),
		).toBe(true);
		expect(facts.repo).toMatchObject({
			ok: true,
			value: {
				fullName: "BENDER_5000/wp-posts-export",
				defaultBranch: "main",
				license: "MIT",
				private: false,
			},
		});
		expect(facts.tree?.ok && facts.tree.value.entries.length).toBeGreaterThan(
			20,
		);
		expect(facts.readme?.ok && facts.readme.value.text.length).toBeGreaterThan(
			1000,
		);
		expect(facts.commits?.ok && facts.commits.value.count).toBeGreaterThan(5);
		expect(
			facts.changes?.ok && facts.changes.value.read.length,
		).toBeGreaterThan(0);
	});

	it("gets results in the same areas as a GitHub project, none of them naming GitHub", async () => {
		const { report } = await checkRecorded(slug, url);
		const areas = new Set(report.results.map((r) => r.ruleId.split("-")[0]));
		for (const area of ["CODE", "README", "LIC", "HIST", "REPRO"]) {
			expect(areas.has(area), area).toBe(true);
		}
		// What shipshape says never names GitHub (the project's own words, its commit titles, may: it mirrors to GitHub).
		const onPurpose = ["ELIG-NOT-PAID-WORK", "ELIG-NOT-SCHOOL"];
		const naming = report.results.filter(
			(r) => !onPurpose.includes(r.ruleId) && r.summary.includes("GitHub"),
		);
		expect(naming.map((r) => r.ruleId)).toEqual([]);
	});

	it("decides the repository, license and history rules from the data", async () => {
		const { result } = await checkRecorded(slug, url);
		expect(result("CODE-HOST").summary).toBe("The code is on GitLab.");
		expect(result("CODE-PUBLIC").status).toBe("pass");
		expect(result("CODE-NOT-EMPTY").status).toBe("pass");
		expect(result("README-PRESENT").status).toBe("pass");
		expect(result("LIC-PRESENT").status).toBe("pass");
		expect(result("LIC-OPEN").status).toBe("pass");
		expect(result("HIST-MULTI").status).toBe("pass");
	});

	it("opens only as many commits as the history rule needs, because GitLab allows 500 requests an hour, and mentions no token", async () => {
		const { facts, result } = await checkRecorded(slug, url);
		expect(facts.changes).toMatchObject({
			ok: true,
			value: { asked: 10, early: true },
		});
		const rule = result("HIST-SIGNIFICANT");
		expect(rule.status).toBe("pass");
		const opened = rule.evidence.find(
			(item) => item.label === "Commits opened",
		)?.value;
		expect(opened).toContain("were not opened, to save requests");
		expect(opened).not.toContain("token");
	});

	it("reads a release's files from its links, by the name GitLab gives them, with no size", async () => {
		const { facts } = await checkRecorded(slug, url);
		expect(facts.releases?.ok && facts.releases.value.releases).toMatchObject([
			{ tag: "v1.1.0", assets: [{ name: "Windows x64 ZIP", size: 0 }] },
			{ tag: "v1.0.0", assets: [{ name: "Código fuente ZIP", size: 0 }] },
		]);
	});

	it("decides a releases link as the Playable URL from the project's own releases", async () => {
		const releases = `${url}/-/releases`;
		const newest = await checkRecorded(slug, url, releases);
		expect(newest.result("PLAY-FORM").summary).toContain("a GitLab release");
		expect(newest.result("PLAY-NOT-SOURCE-RELEASE")).toMatchObject({
			status: "pass",
			summary: expect.stringContaining("v1.1.0"),
		});
		expect(newest.result("PLAY-ONE-PLATFORM").status).toBe("pass");
		const tagged = await checkRecorded(slug, url, `${releases}/v9.9.9`);
		expect(tagged.result("PLAY-NOT-SOURCE-RELEASE")).toMatchObject({
			status: "fail",
			summary: expect.stringContaining("no release has the tag v9.9.9"),
		});
	});

	it("shows GitLab's rate limit, named, in the report", async () => {
		const { report } = await checkRecorded(slug, url);
		expect(report.rateLimit).toMatchObject({ limit: 500, service: "GitLab" });
	});
});
