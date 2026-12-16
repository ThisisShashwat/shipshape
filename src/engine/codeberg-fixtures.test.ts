// Recorded: a real public project on Codeberg (fixtures/codeberg.org__*), read through the same client
// and engine a person's check uses. No Playable URL is given, so no site but codeberg.org is asked.
// The type is given, not detected: the project is a tiny terminal game that was recorded while the
// detector read a games topic as a browser game, and which requests a check makes depends on the type.
import { describe, expect, it } from "vitest";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-13T12:00:00Z"),
};

const slug = "codeberg.org__yanzoro__ttt";
const url = "https://codeberg.org/yanzoro/ttt";

async function checkRecorded() {
	const transport = await loadFixture(fixtureFolder(slug));
	const { facts, report } = await checkSubmission(
		{ codeUrl: url, playableUrl: "", types: ["game-web"] },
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

describe("a recorded project on Codeberg", () => {
	it("is read from codeberg.org's API alone, with no request left unrecorded", async () => {
		const { facts, transport } = await checkRecorded();
		expect(transport.unrecorded).toEqual([]);
		expect(
			transport.requested.every((u) =>
				u.startsWith("https://codeberg.org/api/v1/"),
			),
		).toBe(true);
		expect(facts.repo).toMatchObject({
			ok: true,
			value: { fullName: "yanzoro/ttt", defaultBranch: "main", private: false },
		});
		// Forgejo names no license: the rules read the license file.
		expect(facts.repo?.ok && facts.repo.value.license).toBeUndefined();
		expect(facts.licenseText?.ok).toBe(true);
	});

	it("counts the history from the header and reads its oldest commit from the second page of 50", async () => {
		const { facts } = await checkRecorded();
		expect(facts.commits).toMatchObject({ ok: true, value: { count: 64 } });
		expect(facts.commits?.ok && facts.commits.value.recent).toHaveLength(50);
		expect(
			facts.commits?.ok && facts.commits.value.oldest?.filesChanged,
		).toBeGreaterThan(0);
		expect(facts.changes?.ok && facts.changes.value.read).toHaveLength(10);
	});

	it("gets results in the same areas as a GitHub project, none of what shipshape says naming GitHub", async () => {
		const { report } = await checkRecorded();
		const areas = new Set(report.results.map((r) => r.ruleId.split("-")[0]));
		for (const area of ["CODE", "README", "LIC", "HIST"]) {
			expect(areas.has(area), area).toBe(true);
		}
		const onPurpose = ["ELIG-NOT-PAID-WORK", "ELIG-NOT-SCHOOL"];
		const naming = report.results.filter(
			(r) => !onPurpose.includes(r.ruleId) && r.summary.includes("GitHub"),
		);
		expect(naming.map((r) => r.ruleId)).toEqual([]);
	});

	it("decides the repository, license and history rules from the data", async () => {
		const { result, report } = await checkRecorded();
		expect(result("CODE-HOST").summary).toBe("The code is on Codeberg.");
		expect(result("CODE-PUBLIC").status).toBe("pass");
		expect(result("README-PRESENT").status).toBe("pass");
		expect(result("LIC-PRESENT").status).toBe("pass");
		expect(result("LIC-OPEN").status).toBe("pass");
		expect(result("HIST-MULTI").status).toBe("pass");
		expect(report.rateLimit).toMatchObject({
			limit: 2000,
			service: "Codeberg",
		});
	});
});
