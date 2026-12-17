// Synthetic: the commits and their files are made by hand.
import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import type {
	ChangedFile,
	CommitChange,
	CommitChanges,
} from "../model/github.ts";
import type { Outcome } from "../model/outcome.ts";
import { historyChecks } from "./history.ts";
import { contextOf, failed, fullSubmission, read } from "./test-facts.ts";

const file = (path: string, additions = 20, deletions = 0): ChangedFile => ({
	path,
	additions,
	deletions,
});

const commit = (
	sha: string,
	subject: string,
	...files: ChangedFile[]
): CommitChange => ({
	sha: `${sha}0000000`,
	authoredAt: "2026-03-01T10:00:00Z",
	subject,
	files,
});

const step = (n: number) =>
	commit(`s${n}`, `step ${n}`, file(`src/part${n}.py`));
const readme = (n: number) => commit(`r${n}`, `readme ${n}`, file("README.md"));

function run(
	changes: CommitChanges | Why | undefined,
	codeUrl = fullSubmission.codeUrl,
): Outcome {
	const check = historyChecks["HIST-SIGNIFICANT"];
	if (!check) throw new Error("no check HIST-SIGNIFICANT");
	const fact =
		changes === undefined
			? undefined
			: "reason" in changes
				? failed<CommitChanges>(changes)
				: read(changes);
	return check(
		contextOf({
			changes: fact,
			submission: { ...fullSubmission, codeUrl },
		}),
	);
}

const all = (commits: CommitChange[]): CommitChanges => ({
	read: commits,
	asked: commits.length,
});

const value = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

describe("HIST-SIGNIFICANT", () => {
	it("is met when three or more of the commits change the project", () => {
		const outcome = run(
			all([
				step(1),
				step(2),
				step(3),
				readme(1),
				readme(2),
				readme(3),
				readme(4),
			]),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				"3 of the newest 7 commits change the project (at least 5 lines of its own files each).",
		});
		expect(value(outcome, "Commits that change the project")).toBe(
			"3 (each changes at least 5 lines of the project's own files)",
		);
		expect(
			value(
				outcome,
				"Commits of only README, documentation, pictures or lockfiles",
			),
		).toBe("4");
	});

	it("is a warning when only two do, and says what the others changed", () => {
		const outcome = run(
			all([step(1), step(2), readme(1), readme(2), readme(3)]),
		);
		expect(outcome).toMatchObject({
			kind: "borderline",
			summary:
				"Only 2 of the newest 5 commits change the project; the others change only README, documentation, pictures or lockfiles, or are small edits.",
		});
		expect(value(outcome, "Each commit")).toBe(
			[
				"s100000 step 1: 1 file of the project (20 lines)",
				"s200000 step 2: 1 file of the project (20 lines)",
				"r100000 readme 1: only README or documentation",
				"r200000 readme 2: only README or documentation",
				"r300000 readme 3: only README or documentation",
			].join("\n"),
		);
	});

	it.each([
		[
			"one commit",
			[step(1)],
			"The history has only 1 commit; 3 or more that change the project are needed.",
		],
		[
			"two commits",
			[step(1), step(2)],
			"The history has only 2 commits; 3 or more that change the project are needed.",
		],
	])(
		"a short history in which every commit is a step says it is short, not that the others changed only documents: %s",
		(_name, commits, summary) => {
			const outcome = run(all(commits));
			expect(outcome).toMatchObject({ kind: "borderline", summary });
			expect(value(outcome, "Commits that change the project")).toMatch(
				/^[12] /,
			);
		},
	);

	it("is a warning for a history of README edits alone", () => {
		const outcome = run(all([readme(1), readme(2), readme(3), readme(4)]));
		expect(outcome.kind).toBe("borderline");
		expect(value(outcome, "Commits that change the project")).toMatch(/^0 /);
	});

	it("counts a small edit to a source file apart, and does not count it as a step", () => {
		const tiny = commit("t1", "fix typo", file("src/a.py", 1, 1));
		const outcome = run(all([step(1), step(2), tiny]));
		expect(outcome.kind).toBe("borderline");
		expect(value(outcome, "Small edits to the project's files")).toBe("1");
		expect(value(outcome, "Each commit")).toContain(
			"t100000 fix typo: 1 file of the project (2 lines), a small edit",
		);
	});

	it("does not count the lines of the README or a lockfile towards a step", () => {
		const outcome = run(
			all([
				commit(
					"a",
					"update",
					file("package-lock.json", 900, 800),
					file("README.md", 50),
				),
				commit("b", "tweak", file("src/a.py", 2), file("README.md", 50)),
				step(1),
			]),
		);
		expect(value(outcome, "Commits that change the project")).toMatch(/^1 /);
		expect(value(outcome, "Small edits to the project's files")).toBe("1");
	});

	it("counts a commit of a picture and a source file as a step when the source file has enough lines", () => {
		const outcome = run(
			all([
				commit(
					"a",
					"art",
					file("assets/hero.png", 0, 0),
					file("src/hero.py", 12),
				),
				step(1),
				step(2),
			]),
		);
		expect(outcome.kind).toBe("met");
	});

	it("is met by a history shorter than the number it reads when each commit is a step", () => {
		const outcome = run(all([step(1), step(2), step(3)]));
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("3 of the newest 3 commits"),
		});
	});

	it("says when the newest commits are all that could be opened, and how many were meant to be", () => {
		const outcome = run({
			read: [step(1), step(2), step(3)],
			asked: 10,
			stopped: { reason: "rate-limited", resetAt: "2026-12-12T13:00:00Z" },
		});
		// Three steps are enough whatever the rest holds.
		expect(outcome.kind).toBe("met");
		expect(value(outcome, "Commits opened")).toBe(
			"3 of the newest 10 (the rest were not read: GitHub's request limit is used up until 2026-12-12 13:00 UTC)",
		);
	});

	it("cannot decide when the rate limit stopped the reading and the commits read are not enough", () => {
		const why: Why = {
			reason: "rate-limited",
			resetAt: "2026-12-12T13:00:00Z",
		};
		const outcome = run({
			read: [step(1), readme(1), readme(2), readme(3)],
			asked: 10,
			stopped: why,
		});
		expect(outcome).toMatchObject({ kind: "unavailable", why });
		expect(outcome).toMatchObject({
			summary: expect.stringContaining(
				"Only 4 of the newest 10 commits could be opened",
			),
		});
	});

	it("is unreadable when no commit could be opened", () => {
		expect(run({ reason: "not-found" })).toMatchObject({
			kind: "unavailable",
			why: { reason: "not-found" },
			summary: expect.stringContaining("could not be read"),
		});
	});

	it("steps aside for a repository with no commits", () => {
		expect(run({ read: [], asked: 0 })).toMatchObject({
			kind: "notApplicable",
			summary: "The repository has no commits.",
		});
	});

	it("does not call a commit that lists no files a step, and says so", () => {
		const outcome = run(all([commit("e", "empty commit"), step(1), step(2)]));
		expect(outcome.kind).toBe("borderline");
		expect(value(outcome, "Each commit")).toContain(
			"e000000 empty commit: no files listed",
		);
		expect(value(outcome, "Small edits to the project's files")).toBe("0");
	});

	describe("when the rest of the newest commits were left unopened to save requests", () => {
		const early: CommitChanges = {
			read: [step(1), readme(1), step(2), step(3)],
			asked: 10,
			early: true,
		};

		it("is met, and says how many were opened, how many were not, and that a GitHub token opens all", () => {
			const outcome = run(early);
			expect(outcome).toMatchObject({
				kind: "met",
				summary:
					"3 of the newest 4 commits change the project (at least 5 lines of its own files each).",
			});
			expect(value(outcome, "Commits opened")).toBe(
				"the newest 4, as many as it took to find 3 that change the project (the other 6 of the newest 10 were not opened, to save requests; a GitHub token opens all 10)",
			);
		});

		it("does not mention a token for a host that has none to give", () => {
			const outcome = run(early, "https://gitlab.com/o/r");
			expect(value(outcome, "Commits opened")).toBe(
				"the newest 4, as many as it took to find 3 that change the project (the other 6 of the newest 10 were not opened, to save requests)",
			);
		});

		it("says nothing of it when every commit was opened", () => {
			const outcome = run(all([step(1), step(2), step(3), readme(1)]));
			expect(value(outcome, "Commits opened")).toBe("the newest 4");
		});
	});
});
