// Synthetic: a small Codeberg repository in the shapes Forgejo's REST API answers, replayed by a
// fixture transport. A repository on Codeberg goes through the same gather and the same rules as one on GitHub.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import {
	commitDiffUrl,
	commitsUrl,
	compareUrl,
	languagesUrl,
	rawFileUrl,
	releasesUrl,
	repoUrl,
	topTreeUrl,
	treeUrl,
} from "../fetch/forgejo-urls.ts";
import { checkSubmission } from "./check.ts";
import { gather } from "./gather.ts";

const owner = "someone";
const repo = "tuner";
const codeUrl = `https://codeberg.org/${owner}/${repo}`;
const clock = () => new Date("2026-12-13T12:00:00Z");

const answer = (
	url: string,
	body: unknown,
	headers: Record<string, string> = {},
	status = 200,
): Recorded => ({
	url,
	status,
	headers,
	body: typeof body === "string" ? body : JSON.stringify(body),
});

const commit = (sha: string, date: string, message: string) => ({
	sha,
	commit: { author: { date }, committer: { date }, message },
});

const diff = (path: string, added: number) =>
	[
		`diff --git a/${path} b/${path}`,
		`--- a/${path}`,
		`+++ b/${path}`,
		"@@ -0,0 +1 @@",
		...Array.from({ length: added }, () => "+line"),
		"",
	].join("\n");

const readme = `# Tuner

A command line tool that tunes a guitar from the microphone, for beginners who have no tuner.

## Installation

\`\`\`sh
npm install
\`\`\`

## Usage

\`\`\`sh
npm start
\`\`\`

Built with JavaScript and Express.
`;

const mit = `MIT License

Copyright (c) 2026 Someone

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software.
`;

const rate = {
	ratelimit: '"baseline";r=1990;t=600',
	"ratelimit-policy": '"baseline";q=2000;w=600',
};

function repository(): Recorded[] {
	const blob = (path: string) => ({ path, type: "blob" });
	const everything = {
		tree: [
			blob("README.md"),
			blob("LICENSE"),
			blob("package.json"),
			blob("index.js"),
		],
		truncated: false,
	};
	return [
		answer(
			repoUrl(owner, repo),
			{
				full_name: `${owner}/${repo}`,
				private: false,
				default_branch: "main",
				html_url: codeUrl,
				description: "A tuner.",
				topics: ["music"],
				created_at: "2026-03-01T10:00:00+01:00",
				updated_at: "2026-03-10T10:00:00+01:00",
			},
			rate,
		),
		answer(treeUrl(owner, repo, "main", 1), everything),
		answer(topTreeUrl(owner, repo, "main"), everything),
		answer(rawFileUrl(owner, repo, "main", "README.md"), readme),
		answer(
			rawFileUrl(owner, repo, "main", "package.json"),
			JSON.stringify({
				scripts: { start: "node index.js" },
				dependencies: { express: "4" },
			}),
		),
		answer(rawFileUrl(owner, repo, "main", "LICENSE"), mit),
		answer(languagesUrl(owner, repo), { JavaScript: 9650, HTML: 350 }),
		answer(
			commitsUrl(owner, repo, 1),
			[
				commit("c3", "2026-03-10T10:00:00+01:00", "Add a tuning screen"),
				commit("c2", "2026-03-05T10:00:00+01:00", "Read the microphone"),
				commit("c1", "2026-03-01T10:00:00+01:00", "First commit"),
			],
			{ "x-total-count": "3" },
		),
		answer(commitDiffUrl(owner, repo, "c1"), diff("README.md", 4)),
		answer(commitDiffUrl(owner, repo, "c2"), diff("index.js", 30)),
		answer(commitDiffUrl(owner, repo, "c3"), diff("src/tune.js", 60)),
		answer(releasesUrl(owner, repo), [], { "x-total-count": "0" }),
	];
}

describe("gather on a Codeberg repository", () => {
	it("reads the repository, its files, README, languages and history through Codeberg's API", async () => {
		const transport = FixtureTransport.fromRecordings(repository());
		const facts = await gather({ codeUrl, playableUrl: "" }, transport, {
			now: clock,
		});
		expect(transport.unrecorded).toEqual([]);
		expect(facts.repo).toMatchObject({
			ok: true,
			value: { fullName: "someone/tuner", owner, name: repo },
		});
		expect(facts.repo?.ok && facts.repo.value.license).toBeUndefined();
		expect(facts.readme?.ok && facts.readme.value.summary.title).toBe("Tuner");
		expect(facts.commits).toMatchObject({ ok: true, value: { count: 3 } });
		expect(facts.changes?.ok && facts.changes.value.read).toHaveLength(3);
		expect(facts.rateLimit).toMatchObject({
			limit: 2000,
			remaining: 1990,
			service: "Codeberg",
		});
	});

	it("gets the same areas of results as a GitHub project; the license is read from its file", async () => {
		const transport = FixtureTransport.fromRecordings(repository());
		const { report } = await checkSubmission(
			{ codeUrl, playableUrl: "" },
			transport,
			{
				toolVersion: "t",
				now: clock,
			},
		);
		const status = (id: string) =>
			report.results.find((r) => r.ruleId === id)?.status;
		expect(report.results.find((r) => r.ruleId === "CODE-HOST")?.summary).toBe(
			"The code is on Codeberg.",
		);
		for (const id of [
			"CODE-PUBLIC",
			"README-PRESENT",
			"README-SETUP",
			"README-RUN",
			"LIC-PRESENT",
			"LIC-OPEN",
		]) {
			expect(status(id), id).toBe("pass");
		}
		expect(status("HIST-SIGNIFICANT")).toBe("warn");
		const onPurpose = ["ELIG-NOT-PAID-WORK", "ELIG-NOT-SCHOOL"];
		const naming = report.results.filter(
			(r) => !onPurpose.includes(r.ruleId) && r.summary.includes("GitHub"),
		);
		expect(naming.map((r) => r.ruleId)).toEqual([]);
		expect(report.rateLimit).toMatchObject({ service: "Codeberg" });
	});

	it("shows what changed since an earlier day without line counts, since Codeberg gives none", async () => {
		const compare = answer(compareUrl(owner, repo, "c1", "main"), {
			total_commits: 2,
			commits: [
				commit("c2", "2026-03-05T10:00:00+01:00", "Read the microphone"),
				commit("c3", "2026-03-10T10:00:00+01:00", "Add a tuning screen"),
			],
			files: [
				{ filename: "index.js", status: "modified" },
				{ filename: "src/tune.js", status: "added" },
			],
		});
		const transport = FixtureTransport.fromRecordings([
			...repository(),
			compare,
		]);
		const { report } = await checkSubmission(
			{ codeUrl, playableUrl: "", previousSubmissionDate: "2026-03-02" },
			transport,
			{ toolVersion: "t", now: clock },
		);
		const update = report.results.find(
			(r) => r.ruleId === "DUP-UPDATE-NEW-WORK",
		);
		expect(update?.summary).toContain(
			"Since then: 2 commits changed 2 files, 2 of them of the project.",
		);
		expect(
			update?.evidence.find(
				(e) => e.label === "Files changed since the earlier date",
			)?.value,
		).toBe("2 files: 2 files of the project");
		expect(
			update?.evidence.find((e) => e.label === "The changed files")?.value,
		).toBe("index.js\nsrc/tune.js");
	});
});
