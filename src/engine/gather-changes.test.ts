// Synthetic: the repository, the commit list and the client are made by hand; no request leaves the test.
import { describe, expect, it } from "vitest";
import type { GithubClient } from "../fetch/github.ts";
import type { Fact, Source, Why } from "../model/fact.ts";
import type {
	CommitChange,
	CommitFacts,
	RepoFacts,
	SinceFacts,
} from "../model/github.ts";
import { readChanges, readSince } from "./gather-changes.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";

const now = () => new Date("2026-12-12T12:00:00Z");
const source: Source = {
	label: "x",
	url: "https://github.com/o/r",
	readAt: now().toISOString(),
};
const repo: Fact<RepoFacts> = {
	ok: true,
	source,
	value: {
		owner: "o",
		name: "r",
		defaultBranch: "main",
		htmlUrl: "https://github.com/o/r",
	} as RepoFacts,
};
const limited: Why = {
	reason: "rate-limited",
	resetAt: "2026-12-12T13:00:00Z",
};

function commitList(count: number): Fact<CommitFacts> {
	const recent = Array.from({ length: count }, (_, i) => ({
		sha: `sha${i}`,
		authoredAt: "2026-03-01T10:00:00Z",
		committedAt: "2026-03-01T10:00:00Z",
		subject: `step ${i}`,
	}));
	return { ok: true, source, value: { count, recent } };
}

const changeOf = (sha: string): CommitChange => ({
	sha,
	authoredAt: "2026-03-01T10:00:00Z",
	subject: sha,
	files: [{ path: "a.py", additions: 6, deletions: 0 }],
});

/** A client whose reads of commits succeed until `failFrom` (a count of requests), then fail with `why`. */
function readerAnswering(asked: string[], failFrom: number, why: Why): Reader {
	const github = {
		rateLimit: () => undefined,
		getCommitChange: async (
			_o: string,
			_r: string,
			{ sha }: { sha: string },
		) => {
			asked.push(sha);
			return asked.length > failFrom
				? { ok: false as const, why, source }
				: { ok: true as const, value: changeOf(sha), source };
		},
	} as unknown as GithubClient;
	return {
		host: github,
		run: limiter(1),
		now,
		stopped: {},
	} as unknown as Reader;
}

describe("readChanges", () => {
	it("opens the newest ten commits of a longer history, and no more", async () => {
		const asked: string[] = [];
		const fact = await readChanges(
			readerAnswering(asked, 99, limited),
			repo,
			commitList(40),
		);
		expect(asked).toEqual(Array.from({ length: 10 }, (_, i) => `sha${i}`));
		expect(fact).toMatchObject({ ok: true, value: { asked: 10 } });
		expect(fact.ok && fact.value.read).toHaveLength(10);
		expect(fact.ok && fact.value.stopped).toBeUndefined();
	});

	it("opens every commit of a short history", async () => {
		const asked: string[] = [];
		const fact = await readChanges(
			readerAnswering(asked, 99, limited),
			repo,
			commitList(4),
		);
		expect(fact.ok && fact.value.asked).toBe(4);
		expect(fact.ok && fact.value.read.map((c) => c.sha)).toEqual([
			"sha0",
			"sha1",
			"sha2",
			"sha3",
		]);
	});

	it("keeps what it read and says why when the rate limit stops it, and asks nothing more", async () => {
		const asked: string[] = [];
		const fact = await readChanges(
			readerAnswering(asked, 4, limited),
			repo,
			commitList(40),
		);
		expect(asked).toHaveLength(5);
		expect(fact).toMatchObject({
			ok: true,
			value: { asked: 10, stopped: limited },
		});
		expect(fact.ok && fact.value.read).toHaveLength(4);
	});

	it("is the reason when not one commit could be read", async () => {
		const asked: string[] = [];
		const fact = await readChanges(
			readerAnswering(asked, 0, { reason: "not-found" }),
			repo,
			commitList(40),
		);
		expect(fact).toMatchObject({ ok: false, why: { reason: "not-found" } });
	});

	it("reads nothing for an empty repository", async () => {
		const asked: string[] = [];
		const fact = await readChanges(
			readerAnswering(asked, 99, limited),
			repo,
			commitList(0),
		);
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: true, value: { read: [], asked: 0 } });
	});

	it("carries the reason when the commit list was not read", async () => {
		const asked: string[] = [];
		const list: Fact<CommitFacts> = {
			ok: false,
			why: { reason: "timeout" },
			source,
		};
		const fact = await readChanges(
			readerAnswering(asked, 99, limited),
			repo,
			list,
		);
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: false, why: { reason: "timeout" } });
	});

	it("carries the reason when the repository was not read", async () => {
		const asked: string[] = [];
		const gone: Fact<RepoFacts> = {
			ok: false,
			why: { reason: "not-found" },
			source,
		};
		const fact = await readChanges(
			readerAnswering(asked, 99, limited),
			gone,
			commitList(5),
		);
		expect(asked).toEqual([]);
		expect(fact).toMatchObject({ ok: false, why: { reason: "not-found" } });
	});
});

describe("readSince", () => {
	it("asks for what changed on the default branch after the end of the day given", async () => {
		const asked: unknown[][] = [];
		const answer: SinceFacts = {
			cut: "2026-11-02T23:59:59Z",
			noEarlierCommit: false,
			commits: 3,
			subjects: [],
			files: [],
			filesTruncated: false,
		};
		const github = {
			rateLimit: () => undefined,
			getChangesSince: async (...args: unknown[]) => {
				asked.push(args);
				return { ok: true as const, value: answer, source };
			},
		} as unknown as GithubClient;
		const reader = {
			host: github,
			run: limiter(1),
			now,
			stopped: {},
		} as unknown as Reader;
		const fact = await readSince(reader, repo, "2026-11-02");
		expect(asked).toEqual([["o", "r", "main", "2026-11-02T23:59:59Z"]]);
		expect(fact).toMatchObject({ ok: true, value: { commits: 3 } });
	});
});
