// Synthetic: a small GitLab project in the shapes GitLab's REST API answers, replayed by a fixture
// transport. A project on GitLab goes through the same gather and the same rules as one on GitHub.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import {
	commitDiffUrl,
	commitsUrl,
	languagesUrl,
	projectUrl,
	rawFileUrl,
	releasesUrl,
	topTreeUrl,
	treeUrl,
} from "../fetch/gitlab-urls.ts";
import { checkSubmission } from "./check.ts";
import { gather } from "./gather.ts";

const owner = "group/sub";
const repo = "tuner";
const codeUrl = `https://gitlab.com/${owner}/${repo}`;
const clock = () => new Date("2026-12-12T12:00:00Z");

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

const commit = (id: string, date: string, title: string) => ({
	id,
	title,
	authored_date: date,
	committed_date: date,
});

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

const rate = {
	"ratelimit-limit": "500",
	"ratelimit-remaining": "480",
	"ratelimit-reset": "1797134400",
};

function project(): Recorded[] {
	const blob = (path: string) => ({ path, type: "blob" });
	const commits = [
		commit("c3", "2026-03-10T10:00:00Z", "Add a tuning screen"),
		commit("c2", "2026-03-05T10:00:00Z", "Read the microphone"),
		commit("c1", "2026-03-01T10:00:00Z", "First commit"),
	];
	const diff = (path: string, lines: number) => [
		{
			new_path: path,
			diff: `@@ -0,0 +1,${lines} @@\n${"+line\n".repeat(lines)}`,
		},
	];
	return [
		answer(
			projectUrl(owner, repo),
			{
				path_with_namespace: `${owner}/${repo}`,
				visibility: "public",
				default_branch: "main",
				web_url: codeUrl,
				description: "A tuner.",
				license: { key: "mit" },
				created_at: "2026-03-01T10:00:00.000Z",
				last_activity_at: "2026-03-10T10:00:00.000Z",
			},
			rate,
		),
		answer(treeUrl(owner, repo, "main", 1), [
			blob("README.md"),
			blob("LICENSE"),
			blob("package.json"),
			blob("index.js"),
		]),
		answer(topTreeUrl(owner, repo, "main"), [
			blob("README.md"),
			blob("index.js"),
		]),
		answer(rawFileUrl(owner, repo, "main", "README.md"), readme),
		answer(
			rawFileUrl(owner, repo, "main", "package.json"),
			JSON.stringify({
				scripts: { start: "node index.js" },
				dependencies: { express: "4" },
			}),
		),
		answer(languagesUrl(owner, repo), { JavaScript: 96.5, HTML: 3.5 }),
		answer(commitsUrl(owner, repo, 1), commits),
		answer(commitDiffUrl(owner, repo, "c1"), diff("README.md", 4)),
		answer(commitDiffUrl(owner, repo, "c2"), diff("index.js", 30)),
		answer(commitDiffUrl(owner, repo, "c3"), diff("src/tune.js", 60)),
		answer(releasesUrl(owner, repo), []),
	];
}

describe("gather on a GitLab project", () => {
	it("reads the repository, its files, README, languages and history through GitLab's API", async () => {
		const transport = FixtureTransport.fromRecordings(project());
		const facts = await gather({ codeUrl, playableUrl: "" }, transport, {
			now: clock,
		});
		expect(transport.unrecorded).toEqual([]);
		expect(facts.repo).toMatchObject({
			ok: true,
			value: { fullName: "group/sub/tuner", owner, name: repo, license: "MIT" },
		});
		expect(
			facts.tree?.ok && facts.tree.value.entries.map((e) => e.path),
		).toEqual(["README.md", "LICENSE", "package.json", "index.js"]);
		expect(facts.readme?.ok && facts.readme.value.summary.title).toBe("Tuner");
		expect(facts.languages).toMatchObject({
			ok: true,
			value: { JavaScript: 96.5 },
		});
		expect(facts.commits).toMatchObject({ ok: true, value: { count: 3 } });
		expect(facts.changes?.ok && facts.changes.value.read).toHaveLength(3);
		expect(facts.files?.ok && Object.keys(facts.files.value)).toEqual([
			"package.json",
		]);
		expect(facts.rateLimit).toMatchObject({
			limit: 500,
			remaining: 480,
			service: "GitLab",
		});
	});

	it("gets the same areas of results as a GitHub project, and no message names GitHub", async () => {
		const transport = FixtureTransport.fromRecordings(project());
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
		expect(status("CODE-HOST")).toBe("pass");
		expect(status("CODE-PUBLIC")).toBe("pass");
		expect(status("README-PRESENT")).toBe("pass");
		expect(status("README-SETUP")).toBe("pass");
		expect(status("README-RUN")).toBe("pass");
		expect(status("LIC-PRESENT")).toBe("pass");
		expect(status("LIC-OPEN")).toBe("pass");
		expect(status("HIST-SIGNIFICANT")).toBe("warn");
		const host = report.results.find((r) => r.ruleId === "CODE-HOST");
		expect(host?.summary).toBe("The code is on GitLab.");
		// Two eligibility rules name GitHub on purpose: its organization and the form GitHub Classroom gives.
		const onPurpose = ["ELIG-NOT-PAID-WORK", "ELIG-NOT-SCHOOL"];
		const mentions = report.results
			.filter((r) => !onPurpose.includes(r.ruleId))
			.flatMap((r) =>
				JSON.stringify(r)
					.split(/(?<=[."])/)
					.filter((part) => part.includes("GitHub"))
					.map((part) => `${r.ruleId}: ${part.slice(0, 140)}`),
			);
		expect(mentions).toEqual([]);
		expect(report.rateLimit).toMatchObject({
			remaining: 480,
			service: "GitLab",
		});
	});

	it("says a project GitLab does not show is not public, in GitLab's name", async () => {
		const transport = FixtureTransport.fromRecordings([
			answer(
				projectUrl(owner, repo),
				{ message: "404 Project Not Found" },
				{},
				404,
			),
		]);
		const { report } = await checkSubmission(
			{ codeUrl, playableUrl: "" },
			transport,
			{
				toolVersion: "t",
				now: clock,
			},
		);
		const publicRule = report.results.find((r) => r.ruleId === "CODE-PUBLIC");
		expect(publicRule).toMatchObject({
			status: "fail",
			summary: expect.stringMatching(/^GitLab shows nothing at this address/),
		});
	});
});
