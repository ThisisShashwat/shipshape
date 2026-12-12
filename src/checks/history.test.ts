import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Why } from "../model/fact.ts";
import type { CommitFacts, CommitSummary } from "../model/github.ts";
import type { Outcome } from "../model/outcome.ts";
import { historyChecks } from "./history.ts";
import { contextOf, failed, read, treeOf } from "./test-facts.ts";

// All histories here are hand-made (synthetic).
const commit = (
	authoredAt: string,
	subject = "A change",
	committedAt = authoredAt,
): CommitSummary => ({ sha: "abc", authoredAt, committedAt, subject });

/** `count` commits, newest first, one per day ending on `last` (or all on that day). */
function history(
	count: number,
	options: { sameDay?: boolean; last?: string } = {},
): CommitFacts {
	const last = Date.parse(options.last ?? "2026-03-10T12:00:00Z");
	const recent = Array.from({ length: Math.min(count, 100) }, (_, i) =>
		commit(
			new Date(last - (options.sameDay ? 0 : i * 86_400_000)).toISOString(),
			`step ${count - i}`,
		),
	);
	return { count, recent, ...(recent.at(-1) ? { oldest: recent.at(-1) } : {}) };
}

function outcome(id: string, commits: CommitFacts | undefined | Why) {
	const check = historyChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	const fact =
		commits !== undefined && "reason" in commits
			? failed<CommitFacts>(commits)
			: commits === undefined
				? undefined
				: read(commits);
	return check(
		contextOf({ commits: fact, tree: read(treeOf("a.py", "b.py", "c.py")) }),
	);
}

const evidenceText = (o: Outcome) =>
	"evidence" in o
		? o.evidence.map((e) => `${e.label}: ${e.value}`).join("\n")
		: "";

describe("HIST-MULTI", () => {
	it("no commits is not met, and says so", () => {
		const result = outcome("HIST-MULTI", { count: 0, recent: [] });
		expect(result).toMatchObject({
			kind: "notMet",
			summary: "The repository has no commits.",
		});
	});

	it("one commit is not met", () => {
		const result = outcome("HIST-MULTI", history(1));
		expect(result.kind).toBe("notMet");
		expect(result).toMatchObject({
			summary: expect.stringContaining("single commit"),
		});
	});

	it.each([2, 3, 4])("%i commits is borderline", (count) => {
		const result = outcome("HIST-MULTI", history(count));
		expect(result.kind).toBe("borderline");
		expect(result).toMatchObject({
			summary: expect.stringContaining(`${count} commits`),
		});
	});

	it.each([5, 6, 40, 101, 1800])("%i commits is met", (count) => {
		const result = outcome("HIST-MULTI", history(count));
		expect(result.kind).toBe("met");
		expect(result).toMatchObject({
			summary: `The repository has ${count} commits.`,
		});
	});

	it("shows the count, the first and the latest day as evidence, with a link", () => {
		const result = outcome("HIST-MULTI", history(6));
		expect(evidenceText(result)).toContain("Commits: 6");
		expect(evidenceText(result)).toContain("First commit: 2026-03-05");
		expect(evidenceText(result)).toContain("Latest commit: 2026-03-10");
		expect(result).toMatchObject({
			evidence: [{ url: "https://github.com/o/r" }, {}, {}],
		});
	});

	it("an unreadable history is unavailable with the reason", () => {
		const why: Why = {
			reason: "rate-limited",
			resetAt: "2026-12-12T13:00:00Z",
		};
		expect(outcome("HIST-MULTI", why)).toMatchObject({
			kind: "unavailable",
			why,
		});
	});

	it("a Code URL that is no repository link steps aside", () => {
		expect(
			outcome("HIST-MULTI", { reason: "invalid-link", detail: "no repository" })
				.kind,
		).toBe("notApplicable");
	});

	it("stops loudly when the history was not gathered", () => {
		expect(() => outcome("HIST-MULTI", undefined)).toThrow(/was not gathered/);
	});
});

describe("HIST-SPREAD", () => {
	it("commits on several days are met, with the span", () => {
		const result = outcome("HIST-SPREAD", history(5));
		expect(result).toMatchObject({
			kind: "met",
			summary:
				"The commits were made on 5 different days, from 2026-03-06 to 2026-03-10.",
		});
	});

	it("two days is enough", () => {
		expect(outcome("HIST-SPREAD", history(2)).kind).toBe("met");
	});

	it("all commits on one day is not met, and says how many", () => {
		const result = outcome("HIST-SPREAD", history(7, { sameDay: true }));
		expect(result.kind).toBe("notMet");
		expect(result).toMatchObject({
			summary: "All 7 commits were made on one day (2026-03-10).",
		});
	});

	it("a single commit is on one day", () => {
		expect(outcome("HIST-SPREAD", history(1))).toMatchObject({
			kind: "notMet",
			summary: "The only commit was made on one day (2026-03-10).",
		});
	});

	it("an empty history has nothing to spread", () => {
		expect(outcome("HIST-SPREAD", { count: 0, recent: [] }).kind).toBe(
			"notApplicable",
		);
	});

	it("an unreadable history is unavailable", () => {
		expect(outcome("HIST-SPREAD", { reason: "timeout" }).kind).toBe(
			"unavailable",
		);
	});
});

describe("HIST-STORY", () => {
	it("always asks a person, and shows the numbers", () => {
		const result = outcome("HIST-STORY", history(12));
		expect(result.kind).toBe("needsPerson");
		expect(result).toMatchObject({
			summary: expect.stringContaining("12 commits on 12 days."),
		});
	});

	it("says one commit and one day in the singular", () => {
		expect(outcome("HIST-STORY", history(1))).toMatchObject({
			summary: expect.stringContaining("1 commit on 1 day."),
		});
	});

	it("shows exactly the evidence the catalogue lists for its question", () => {
		const result = outcome("HIST-STORY", history(12));
		const wanted = ruleById.get("HIST-STORY")?.question?.evidence ?? [];
		const labels =
			"evidence" in result ? result.evidence.map((e) => e.label) : [];
		expect(labels).toEqual([...wanted]);
	});

	it("shows the last ten subjects, newest first, one a line", () => {
		const result = outcome("HIST-STORY", history(12));
		const subjects =
			"evidence" in result
				? (result.evidence.find((e) => e.label === "The last ten subjects")
						?.value ?? "")
				: "";
		expect(subjects.split("\n")).toHaveLength(10);
		expect(subjects.startsWith("step 12\nstep 11")).toBe(true);
	});

	it("shows the share of the files that came in the first commit", () => {
		const commits = history(3);
		const oldest = { ...(commits.oldest as CommitSummary), filesChanged: 3 };
		const result = outcome("HIST-STORY", { ...commits, oldest });
		expect(evidenceText(result)).toContain(
			"First-commit share: 100% of the 3 files in the repository now were in the first commit",
		);
	});

	it("says the share is not known when the first commit's files could not be read", () => {
		const result = outcome("HIST-STORY", history(3));
		expect(evidenceText(result)).toContain("First-commit share: not known");
	});

	it("reports dates that are more than a day apart", () => {
		const commits: CommitFacts = {
			count: 2,
			recent: [
				commit("2026-03-02T00:00:00Z", "b", "2026-03-20T00:00:00Z"),
				commit("2026-03-01T00:00:00Z", "a"),
			],
		};
		expect(evidenceText(outcome("HIST-STORY", commits))).toContain(
			"1 of the newest 2 commits have the two dates more than a day apart",
		);
		expect(evidenceText(outcome("HIST-STORY", history(3)))).toContain(
			"Author and committer date differences: none",
		);
	});

	it("an empty history is not applicable, an unreadable one unavailable", () => {
		expect(outcome("HIST-STORY", { count: 0, recent: [] }).kind).toBe(
			"notApplicable",
		);
		expect(outcome("HIST-STORY", { reason: "timeout" }).kind).toBe(
			"unavailable",
		);
	});
});
