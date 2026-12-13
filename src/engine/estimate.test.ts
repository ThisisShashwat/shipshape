// The request counts below come from running the GitHub client on synthetic (hand-made) responses.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
import { githubClient } from "../fetch/github.ts";
import {
	commitsUrl,
	commitUrl,
	languagesUrl,
	pullFilesUrl,
	pullUrl,
	rawUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "../fetch/github-urls.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import { estimateRequests, extraReads } from "./estimate.ts";

const submission = (playableUrl = "https://example.com"): Submission => ({
	codeUrl: "https://github.com/o/r",
	playableUrl,
});

describe("extraReads", () => {
	it("asks for releases only for the types whose own rules use them", () => {
		expect(extraReads(submission(), ["cli"])).toMatchObject({
			releases: true,
			pull: false,
		});
		expect(extraReads(submission(), ["web-app", "library"])).toMatchObject({
			releases: false,
			pull: false,
		});
	});

	it("asks for the pull request of a contribution, and for releases when the Playable URL is a release page", () => {
		expect(extraReads(submission(), ["contribution"]).pull).toBe(true);
		expect(
			extraReads(submission("https://github.com/o/r/releases"), ["web-app"]),
		).toMatchObject({ releases: true, pull: false });
	});

	it("asks for nothing extra when no type is known", () => {
		expect(extraReads(submission(), [])).toMatchObject({
			releases: false,
			pull: false,
			since: false,
		});
	});

	it("asks for the work since an earlier submission only when a real date is given", () => {
		const dated = (previousSubmissionDate: string): Submission => ({
			...submission(),
			previousSubmissionDate,
		});
		expect(extraReads(dated("2026-11-02"), ["web-app"]).since).toBe(true);
		expect(extraReads(dated("2026-11-02"), []).since).toBe(true);
		expect(extraReads(dated("2026-02-30"), ["web-app"]).since).toBe(false);
		expect(extraReads(dated("last week"), ["web-app"]).since).toBe(false);
		expect(extraReads(submission(), ["web-app"]).since).toBe(false);
	});
});

describe("estimateRequests", () => {
	it.each<[ProjectType, number]>([
		["web-app", 17],
		["game-web", 17],
		["game-download", 18],
		["game-platform", 18],
		["game-roblox", 17],
		["mobile-app", 18],
		["desktop-app", 18],
		["cli", 18],
		["library", 17],
		["browser-extension", 17],
		["bot", 17],
		["mod-plugin", 17],
		["docker-image", 17],
		["low-level", 18],
		["contribution", 9],
		["self-hosted", 17],
		["hardware", 17],
	])("%s takes up to %i requests to the GitHub API", (type, api) => {
		expect(estimateRequests(submission(), [type])).toEqual({
			api,
			files: 0,
			total: api,
		});
	});

	it("adds the releases for a Playable URL that is a releases link, whatever the type", () => {
		for (const url of [
			"https://github.com/o/r/releases",
			"https://github.com/o/r/releases/latest",
			"https://github.com/o/r/releases/tag/v1",
		]) {
			expect(estimateRequests(submission(url), ["web-app"]).api).toBe(18);
		}
	});

	it("adds one request for each file to read, and says they are not API requests", () => {
		expect(estimateRequests(submission(), ["hardware"], 3)).toEqual({
			api: 17,
			files: 3,
			total: 20,
		});
	});

	it("counts .gitmodules and one lookup for each of the first few submodules", () => {
		expect(estimateRequests(submission(), ["hardware"], 0, 3)).toEqual({
			api: 20,
			files: 1,
			total: 21,
		});
		expect(estimateRequests(submission(), ["hardware"], 2, 12)).toEqual({
			api: 22,
			files: 3,
			total: 25,
		});
	});

	it("counts the releases and the pull request once however many types ask", () => {
		expect(
			estimateRequests(submission(), ["cli", "desktop-app", "mobile-app"]).api,
		).toBe(18);
		expect(estimateRequests(submission(), ["cli", "contribution"]).api).toBe(
			20,
		);
	});

	it("takes a project of no known type to be an ordinary one, whose newest commits are opened too", () => {
		expect(estimateRequests(submission(), []).api).toBe(17);
	});
});

describe("a full read makes the estimated number of requests", () => {
	const answer = (
		url: string,
		body: unknown,
		headers: Record<string, string> = {},
	): Recorded => ({
		url,
		status: 200,
		headers,
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
	const commit = (sha: string) => ({
		sha,
		commit: { author: { date: "2026-01-01T00:00:00Z" }, message: "m" },
	});
	const lastLink = `<https://api.github.com/repositories/1/commits?per_page=100&page=3>; rel="last"`;
	// The newest page holds more commits than the ten whose files are opened.
	const newest = Array.from({ length: 12 }, (_, i) => commit(`n${i}`));

	const everything: Recorded[] = [
		answer(repoUrl("o", "r"), { full_name: "o/r", default_branch: "main" }),
		answer(treeUrl("o", "r", "main"), { tree: [], truncated: false }),
		answer(readmeUrl("o", "r"), "# r"),
		answer(languagesUrl("o", "r"), {}),
		answer(commitsUrl("o", "r"), newest, { link: lastLink }),
		answer(commitsUrl("o", "r", 3), [commit("old")]),
		answer(commitUrl("o", "r", "old"), { files: [] }),
		...newest.map(({ sha }) =>
			answer(commitUrl("o", "r", sha), { ...commit(sha), files: [] }),
		),
		answer(releasesUrl("o", "r"), []),
		answer(pullUrl("o", "r", 7), { number: 7, state: "open" }),
		answer(pullFilesUrl("o", "r", 7), []),
		answer(rawUrl("o", "r", "main", "package.json"), "{}"),
		answer(rawUrl("o", "r", "main", "README.md"), "#"),
	];

	/** What the engine will do for a project: the same reads in the same order. */
	async function read(options: {
		releases?: boolean;
		pull?: boolean;
		files?: string[];
		/** The newest commits are opened, as for every type but a contribution. Default: yes. */
		changes?: boolean;
	}) {
		const transport = FixtureTransport.fromRecordings(everything);
		const github = githubClient(transport);
		await github.getRepo("o", "r");
		await github.getTree("o", "r", "main");
		await github.getReadme("o", "r");
		await github.getLanguages("o", "r");
		const history = await github.getCommitFacts("o", "r");
		if (options.changes !== false && history.ok) {
			for (const commit of history.value.recent.slice(0, 10)) {
				await github.getCommitChange("o", "r", commit);
			}
		}
		if (options.releases) await github.getReleases("o", "r");
		if (options.pull) {
			await github.getPull("o", "r", 7);
			await github.getPullFiles("o", "r", 7);
		}
		await github.getFileTexts("o", "r", "main", options.files ?? []);
		const requests = transport.requested;
		return {
			api: requests.filter((url) => url.startsWith("https://api.github.com/"))
				.length,
			files: requests.filter((url) =>
				url.startsWith("https://raw.githubusercontent.com/"),
			).length,
			unrecorded: transport.unrecorded,
		};
	}

	it("seventeen API requests for a project with a long history: seven, and the files of the newest ten commits", async () => {
		const found = await read({});
		expect(found).toMatchObject({ api: 17, files: 0, unrecorded: [] });
		expect(estimateRequests(submission(), ["web-app"]).api).toBe(found.api);
	});

	it("eighteen with releases", async () => {
		const found = await read({ releases: true });
		expect(found.api).toBe(18);
		expect(estimateRequests(submission(), ["cli"]).api).toBe(found.api);
	});

	it("nine for a contribution, whose commits are not opened", async () => {
		const found = await read({ pull: true, changes: false });
		expect(found.api).toBe(9);
		expect(estimateRequests(submission(), ["contribution"]).api).toBe(
			found.api,
		);
	});

	it("one raw request for each file read, and the total matches", async () => {
		const found = await read({ files: ["package.json", "README.md"] });
		expect(found).toMatchObject({ api: 17, files: 2 });
		const estimate = estimateRequests(submission(), ["web-app"], 2);
		expect([estimate.api, estimate.files]).toEqual([found.api, found.files]);
		expect(estimate.total).toBe(found.api + found.files);
	});

	it.each([
		["Durburz__interphase"],
		["pod4g__hiper"],
		["ramazancetinkaya__snake-game"],
	])(
		"%s (recorded): a short history takes one request less than the estimate",
		async (slug) => {
			const [owner = "", repo = ""] = slug.split("__");
			const transport = await loadFixture(fixtureFolder(slug));
			const github = githubClient(transport);
			const info = await github.getRepo(owner, repo);
			const branch = info.ok ? info.value.defaultBranch : "main";
			await github.getTree(owner, repo, branch);
			await github.getReadme(owner, repo);
			await github.getLanguages(owner, repo);
			const history = await github.getCommitFacts(owner, repo);
			for (const commit of history.ok
				? history.value.recent.slice(0, 10)
				: []) {
				await github.getCommitChange(owner, repo, commit);
			}
			expect(transport.requested).toHaveLength(
				estimateRequests(submission(), ["web-app"]).api - 1,
			);
		},
	);
});
