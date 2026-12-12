import { describe, expect, it } from "vitest";
import type { CommitFacts, CommitSummary } from "../model/github.ts";
import { digestCommits } from "./commits.ts";

// Hand-made histories (synthetic).
const commit = (
	authoredAt: string,
	subject = "A change",
	committedAt = authoredAt,
): CommitSummary => ({ sha: "abc", authoredAt, committedAt, subject });

function history(
	dates: string[],
	more: Partial<CommitFacts> = {},
): CommitFacts {
	const recent = dates.map((date) => commit(date));
	return { count: dates.length, recent, ...more };
}

describe("digestCommits", () => {
	it("an empty history has no days and no dates", () => {
		expect(digestCommits({ count: 0, recent: [] })).toEqual({
			count: 0,
			days: 0,
			datesApart: 0,
			commitsRead: 0,
			subjects: [],
		});
	});

	it("takes the first day from the oldest commit and the last from the newest, in UTC", () => {
		const digest = digestCommits(
			history(["2026-03-02T23:30:00Z", "2026-03-01T01:00:00Z"], {
				oldest: commit("2026-02-20T09:00:00Z"),
			}),
		);
		expect(digest).toMatchObject({
			firstDay: "2026-02-20",
			lastDay: "2026-03-02",
			days: 3,
		});
	});

	it("reads a time with an offset as the UTC day it falls on", () => {
		const digest = digestCommits(history(["2026-03-02T01:00:00+05:30"]));
		expect(digest.lastDay).toBe("2026-03-01");
	});

	it("all commits on one day is one day", () => {
		const digest = digestCommits(
			history(["2026-03-01T18:00:00Z", "2026-03-01T09:00:00Z"]),
		);
		expect(digest).toMatchObject({
			days: 1,
			firstDay: "2026-03-01",
			lastDay: "2026-03-01",
		});
	});

	it("falls back on the last commit read when the oldest is not given", () => {
		const digest = digestCommits(
			history(["2026-03-05T00:00:00Z", "2026-03-01T00:00:00Z"]),
		);
		expect(digest.firstDay).toBe("2026-03-01");
	});

	it("counts commits whose author and committer dates are more than a day apart, and not those exactly a day apart", () => {
		const digest = digestCommits({
			count: 3,
			recent: [
				commit("2026-03-03T00:00:00Z", "a", "2026-03-10T00:00:00Z"),
				commit("2026-03-02T00:00:00Z", "b", "2026-03-03T00:00:00Z"),
				commit("2026-03-01T00:00:00Z", "c", "2026-03-01T05:00:00Z"),
			],
		});
		expect(digest.datesApart).toBe(1);
	});

	it("the share of the final files that came in the first commit, never over 1", () => {
		const oldest = { ...commit("2026-03-01T00:00:00Z"), filesChanged: 6 };
		expect(
			digestCommits(history(["2026-03-01T00:00:00Z"], { oldest }), 8)
				.firstCommitShare,
		).toBe(0.75);
		expect(
			digestCommits(history(["2026-03-01T00:00:00Z"], { oldest }), 4)
				.firstCommitShare,
		).toBe(1);
	});

	it("has no share when the file count, the commit detail or the final files are missing", () => {
		const oldest = { ...commit("2026-03-01T00:00:00Z"), filesChanged: 6 };
		const withoutDetail = commit("2026-03-01T00:00:00Z");
		expect(digestCommits(history([], { oldest }))).not.toHaveProperty(
			"firstCommitShare",
		);
		expect(digestCommits(history([], { oldest }), 0)).not.toHaveProperty(
			"firstCommitShare",
		);
		expect(
			digestCommits(history([], { oldest: withoutDetail }), 5),
		).not.toHaveProperty("firstCommitShare");
	});

	it("keeps the newest ten subjects, newest first", () => {
		const recent = Array.from({ length: 14 }, (_, i) =>
			commit(
				`2026-03-${String(14 - i).padStart(2, "0")}T00:00:00Z`,
				`step ${14 - i}`,
			),
		);
		const digest = digestCommits({ count: 14, recent });
		expect(digest.subjects).toHaveLength(10);
		expect(digest.subjects[0]).toBe("step 14");
		expect(digest.subjects[9]).toBe("step 5");
		expect(digest.commitsRead).toBe(14);
	});

	it("ignores a date that is not a time rather than failing", () => {
		const digest = digestCommits(
			history(["not a date", "2026-03-01T00:00:00Z"]),
		);
		expect(digest.days).toBe(1);
	});
});
