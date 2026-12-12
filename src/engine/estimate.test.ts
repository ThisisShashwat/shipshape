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
		expect(extraReads(submission(), ["cli"])).toEqual({
			releases: true,
			pull: false,
		});
		expect(extraReads(submission(), ["web-app", "library"])).toEqual({
			releases: false,
			pull: false,
		});
	});

	it("asks for the pull request of a contribution, and for releases when the Playable URL is a release page", () => {
		expect(extraReads(submission(), ["contribution"]).pull).toBe(true);
		expect(
			extraReads(submission("https://github.com/o/r/releases"), ["web-app"]),
		).toEqual({ releases: true, pull: false });
	});

	it("asks for nothing extra when no type is known", () => {
		expect(extraReads(submission(), [])).toEqual({
			releases: false,
			pull: false,
		});
	});
});

describe("estimateRequests", () => {
	it.each<[ProjectType, number]>([
		["web-app", 7],
		["game-web", 7],
		["game-download", 8],
		["game-platform", 8],
		["game-roblox", 7],
		["mobile-app", 8],
		["desktop-app", 8],
		["cli", 8],
		["library", 7],
		["browser-extension", 7],
		["bot", 7],
		["mod-plugin", 7],
		["docker-image", 7],
		["low-level", 8],
		["contribution", 9],
		["self-hosted", 7],
		["hardware", 7],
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
			expect(estimateRequests(submission(url), ["web-app"]).api).toBe(8);
		}
	});

	it("adds one request for each file to read, and says they are not API requests", () => {
		expect(estimateRequests(submission(), ["hardware"], 3)).toEqual({
			api: 7,
			files: 3,
			total: 10,
		});
	});

	it("counts .gitmodules and one lookup for each of the first few submodules", () => {
		expect(estimateRequests(submission(), ["hardware"], 0, 3)).toEqual({
			api: 10,
			files: 1,
			total: 11,
		});
		expect(estimateRequests(submission(), ["hardware"], 2, 12)).toEqual({
			api: 12,
			files: 3,
			total: 15,
		});
	});

	it("counts the releases and the pull request once however many types ask", () => {
		expect(
			estimateRequests(submission(), ["cli", "desktop-app", "mobile-app"]).api,
		).toBe(8);
		expect(estimateRequests(submission(), ["cli", "contribution"]).api).toBe(
			10,
		);
	});

	it("counts nothing extra for no types", () => {
		expect(estimateRequests(submission(), []).api).toBe(7);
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

	const everything: Recorded[] = [
		answer(repoUrl("o", "r"), { full_name: "o/r", default_branch: "main" }),
		answer(treeUrl("o", "r", "main"), { tree: [], truncated: false }),
		answer(readmeUrl("o", "r"), "# r"),
		answer(languagesUrl("o", "r"), {}),
		answer(commitsUrl("o", "r"), [commit("new")], { link: lastLink }),
		answer(commitsUrl("o", "r", 3), [commit("old")]),
		answer(commitUrl("o", "r", "old"), { files: [] }),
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
	}) {
		const transport = FixtureTransport.fromRecordings(everything);
		const github = githubClient(transport);
		await github.getRepo("o", "r");
		await github.getTree("o", "r", "main");
		await github.getReadme("o", "r");
		await github.getLanguages("o", "r");
		await github.getCommitFacts("o", "r");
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

	it("seven API requests for a project with a long history", async () => {
		const found = await read({});
		expect(found).toMatchObject({ api: 7, files: 0, unrecorded: [] });
		expect(estimateRequests(submission(), ["web-app"]).api).toBe(found.api);
	});

	it("eight with releases", async () => {
		const found = await read({ releases: true });
		expect(found.api).toBe(8);
		expect(estimateRequests(submission(), ["cli"]).api).toBe(found.api);
	});

	it("nine for a contribution", async () => {
		const found = await read({ pull: true });
		expect(found.api).toBe(9);
		expect(estimateRequests(submission(), ["contribution"]).api).toBe(
			found.api,
		);
	});

	it("one raw request for each file read, and the total matches", async () => {
		const found = await read({ files: ["package.json", "README.md"] });
		expect(found).toMatchObject({ api: 7, files: 2 });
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
			await github.getCommitFacts(owner, repo);
			expect(transport.requested).toHaveLength(
				estimateRequests(submission(), ["web-app"]).api - 1,
			);
		},
	);
});
