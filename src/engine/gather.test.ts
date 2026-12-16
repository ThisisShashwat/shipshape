import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	loadFixture,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import {
	commitsUrl,
	languagesUrl,
	pullFilesUrl,
	pullUrl,
	rawUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "../fetch/github-urls.ts";
import type { Submission } from "../model/submission.ts";
import { estimateRequests } from "./estimate.ts";
import { gather } from "./gather.ts";
import { withToken } from "./test-token.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

// Recorded pages (fixtures/pages): a live GitHub Pages site and a missing page of the same site.
const livePage = "https://ramazancetinkaya.github.io/snake-game/";
const missingPage =
	"https://ramazancetinkaya.github.io/snake-game/nothing-here";

// No Playable URL unless a test gives one: the tests that do not look at it ask the site nothing.
function submissionFor(
	codeUrl: string,
	more: Partial<Submission> = {},
): Submission {
	return { codeUrl, playableUrl: "", ...more };
}

/** `token`: the recordings answer as GitHub does a person with a token, so every commit is opened. */
async function gatherRecorded(
	slug: string,
	more: Partial<Submission> = {},
	token = false,
) {
	const recorded = await loadFixtures([
		fixtureFolder(slug),
		pagesFolder,
		registriesFolder,
	]);
	const transport = token ? withToken(recorded) : recorded;
	const [owner, repo] = slug.split("__");
	const facts = await gather(
		submissionFor(`https://github.com/${owner}/${repo}`, {
			playableUrl: livePage,
			...more,
		}),
		transport,
		{ now: clock },
	);
	return { facts, transport };
}

const api = (urls: string[]) =>
	urls.filter((url) => url.startsWith("https://api.github.com/"));
const raw = (urls: string[]) =>
	urls.filter((url) => url.startsWith("https://raw.githubusercontent.com/"));
const elsewhere = (urls: string[]) =>
	urls.filter(
		(url) =>
			!url.startsWith("https://api.github.com/") &&
			!url.startsWith("https://raw.githubusercontent.com/"),
	);

describe("gather on recorded repositories", () => {
	it("reads a command-line tool: manifests before the type, then history and releases", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		expect(facts.types).toMatchObject({
			detected: ["cli"],
			chosen: ["cli"],
			overridden: false,
		});
		expect(facts.files?.ok && Object.keys(facts.files.value)).toEqual([
			"package.json",
		]);
		for (const key of [
			"repo",
			"tree",
			"readme",
			"languages",
			"commits",
			"releases",
		] as const) {
			expect(facts[key]?.ok, key).toBe(true);
		}
		expect(facts.readme?.ok && facts.readme.value.summary.title).toBeTruthy();
		expect(facts.pull).toBeUndefined();
		expect(transport.unrecorded).toEqual([]);
	});

	it("with a token makes exactly the estimated requests, one fewer for a short history", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper", {}, true);
		const estimate = estimateRequests(facts.submission, facts.types.chosen, 1);
		expect(api(transport.requested)).toHaveLength(estimate.api - 1);
		expect(raw(transport.requested)).toHaveLength(estimate.files);
		expect(facts.changes).toMatchObject({ ok: true, value: { asked: 10 } });
		expect(facts.changes?.ok && facts.changes.value.read).toHaveLength(10);
	});

	it("without a token opens the newest commits only until the rule is met, and the estimate stays an upper bound", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		const estimate = estimateRequests(facts.submission, facts.types.chosen, 1);
		// Newest first, the commits that change the project are the 3rd, 4th and 6th: six are opened.
		expect(facts.changes).toMatchObject({
			ok: true,
			value: { asked: 10, early: true },
		});
		expect(facts.changes?.ok && facts.changes.value.read).toHaveLength(6);
		expect(api(transport.requested)).toHaveLength(estimate.api - 1 - 4);
		expect(raw(transport.requested)).toHaveLength(estimate.files);
	});

	it("asks the Playable URL's site twice, a probe and a page read, and neither counts against GitHub's limit", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		expect(facts.playable?.ok && facts.playable.value).toMatchObject({
			readable: true,
			status: 200,
			url: livePage,
			contentType: "text/html; charset=utf-8",
			headers: { server: "GitHub.com" },
			redirects: [],
		});
		// The README's own pictures are asked of their hosts too (not GitHub's), so only the site counts here.
		expect(
			elsewhere(transport.requested).filter((url) => url.startsWith(livePage)),
		).toEqual([livePage, livePage]);
		expect(facts.page?.ok && facts.page.value).toMatchObject({
			status: 200,
			html: true,
			url: livePage,
		});
		expect(facts.playable?.source).toMatchObject({
			label: "Playable URL",
			url: livePage,
			readAt: "2026-12-12T12:00:00.000Z",
		});
	});

	it.each([
		[missingPage, 404, 0, "GitHub.com"],
		["http://ramazancetinkaya.github.io/snake-game", 200, 2, "GitHub.com"],
		["https://www.npmjs.com/package/hiper", 403, 0, "cloudflare"],
	])(
		"records how %s answered: status %i, %i redirects",
		async (url, status, hops, server) => {
			const { facts } = await gatherRecorded("pod4g__hiper", {
				playableUrl: url,
			});
			const probe = facts.playable?.ok ? facts.playable.value : undefined;
			expect(probe).toMatchObject({ readable: true, status });
			expect(probe?.readable && probe.redirects).toHaveLength(hops);
			expect(probe?.readable && probe.headers.server).toBe(server);
		},
	);

	it("asks npm about the package a command-line tool's link names, from a recorded answer", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper", {
			playableUrl: "https://www.npmjs.com/package/hiper",
		});
		expect(facts.registry).toMatchObject({
			ok: true,
			value: {
				service: "npm",
				name: "hiper",
				status: 200,
				found: true,
				links: [{ field: "homepage", url: "https://github.com/pod4g/hiper" }],
				commands: ["hiper"],
			},
		});
		expect(transport.requested).toContain(
			"https://registry.npmjs.org/hiper/latest",
		);
		// It is not a GitHub request: the estimate and the API count do not change.
		expect(api(transport.requested).length).toBeLessThanOrEqual(18);
	});

	it("reads no registry when the Playable URL is not a package page", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		expect(facts.registry).toMatchObject({
			ok: false,
			why: { reason: "invalid-link" },
		});
		expect(
			transport.requested.some((url) => url.includes("registry.npmjs.org")),
		).toBe(false);
	});

	it("keeps the time to the first byte the site answered with", async () => {
		const { facts } = await gatherRecorded("pod4g__hiper");
		const probe = facts.playable?.ok ? facts.playable.value : undefined;
		expect(probe?.readable && probe.timing.firstByteMs).toBeGreaterThan(0);
	});

	it("reads a library's entry file, and then the files it re-exports everything from", async () => {
		const { facts, transport } = await gatherRecorded(
			"ednanf__react-swiftstacks",
			{},
			true,
		);
		expect(facts.entry?.ok && Object.keys(facts.entry.value).sort()).toEqual([
			"src/HStack.tsx",
			"src/VStack.tsx",
			"src/ZStack.tsx",
			"src/index.ts",
		]);
		const branch = "master";
		for (const path of ["index.ts", "VStack.tsx", "HStack.tsx", "ZStack.tsx"]) {
			expect(transport.requested).toContain(
				rawUrl("ednanf", "react-swiftstacks", branch, `src/${path}`),
			);
		}
		// Raw files are not GitHub API requests: the count the estimate gives for the API is unchanged.
		expect(api(transport.requested)).toHaveLength(
			estimateRequests(submissionFor(""), ["library"]).api - 1,
		);
	});

	it("reads a library's docs folder as an empty fact, with no request, when the repository has none", async () => {
		const { facts, transport } = await gatherRecorded(
			"ednanf__react-swiftstacks",
		);
		expect(facts.docs).toMatchObject({ ok: true, value: {} });
		expect(transport.requested.filter((url) => url.includes("/docs/"))).toEqual(
			[],
		);
	});

	it("reads no docs files for a type that has no rule about them", async () => {
		const { facts } = await gatherRecorded("SydX-pages__tuido");
		expect(facts.docs).toBeUndefined();
	});

	it("reads no entry files for a type that has no rule about them", async () => {
		const { facts } = await gatherRecorded("pod4g__hiper");
		expect(facts.entry).toBeUndefined();
	});

	it("does not read releases for a type whose rules do not use them", async () => {
		const { transport } = await gatherRecorded("ednanf__react-swiftstacks");
		expect(transport.requested).not.toContain(
			releasesUrl("ednanf", "react-swiftstacks"),
		);
	});

	it("a hardware project reads no manifests and no releases (only its KiCad 5 schematic, and .gitmodules for its submodules)", async () => {
		const { facts, transport } = await gatherRecorded("Durburz__interphase");
		expect(facts.types.chosen).toEqual(["hardware"]);
		expect(facts.files?.ok && facts.files.value).toEqual({});
		// The two reads run at the same time, so the order they are asked in is not a rule.
		expect(raw(transport.requested).sort()).toEqual(
			[
				rawUrl("Durburz", "interphase", "master", "interphase.sch"),
				rawUrl("Durburz", "interphase", "master", ".gitmodules"),
			].sort(),
		);
		expect(transport.requested).not.toContain(
			releasesUrl("Durburz", "interphase"),
		);
	});

	it("an override replaces the detected types, keeps the detection, and plans the reads for the chosen types", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper", {
			types: ["web-app"],
		});
		expect(facts.types).toMatchObject({
			detected: ["cli"],
			chosen: ["web-app"],
			overridden: true,
		});
		expect(facts.releases).toBeUndefined();
		expect(transport.requested).not.toContain(releasesUrl("pod4g", "hiper"));
	});

	it("an empty override list is no override", async () => {
		const { facts } = await gatherRecorded("pod4g__hiper", { types: [] });
		expect(facts.types).toMatchObject({ chosen: ["cli"], overridden: false });
	});

	it("says the chosen types once, before the reads they decide, so the checks they need can be fetched meanwhile", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const said: { types: readonly string[]; requestsSoFar: number }[] = [];
		await gather(submissionFor("https://github.com/pod4g/hiper"), transport, {
			now: clock,
			onTypes: (types) =>
				said.push({ types, requestsSoFar: transport.requested.length }),
		});
		expect(said).toHaveLength(1);
		expect(said[0]?.types).toEqual(["cli"]);
		// The tree, README, languages and the repository itself were read; the commits and the
		// releases, which the type decides, were not yet.
		const before = transport.requested.slice(0, said[0]?.requestsSoFar);
		expect(before).not.toContain(commitsUrl("pod4g", "hiper"));
		expect(before).not.toContain(releasesUrl("pod4g", "hiper"));
		expect(transport.requested).toContain(commitsUrl("pod4g", "hiper"));
	});

	it("says the types the person chose, and none for a project with no known type", async () => {
		const chosen: (readonly string[])[] = [];
		const transport = await loadFixture(fixtureFolder("pod4g__hiper"));
		await gather(submissionFor("https://github.com/pod4g/hiper"), transport, {
			now: clock,
			onTypes: (types) => chosen.push(types),
		});
		await gather(
			submissionFor("https://github.com/pod4g/hiper", { types: ["hardware"] }),
			transport,
			{ now: clock, onTypes: (types) => chosen.push(types) },
		);
		await gather(submissionFor("not a link"), transport, {
			now: clock,
			onTypes: (types) => chosen.push(types),
		});
		expect(chosen).toEqual([["cli"], ["hardware"], []]);
	});

	it("keeps the rate limit GitHub reported, the clock and the environment", async () => {
		const transport = await loadFixture(fixtureFolder("pod4g__hiper"));
		const facts = await gather(
			submissionFor("https://github.com/pod4g/hiper"),
			transport,
			{ now: clock, hasToken: true },
		);
		expect(facts.gatheredAt).toBe("2026-12-12T12:00:00.000Z");
		expect(facts.environment).toEqual({ transport: "node", hasToken: true });
		expect(facts.rateLimit?.limit).toBe(60);
	});

	it("reads the git submodules of a repository, and whether each is a public repository", async () => {
		const { facts, transport } = await gatherRecorded("Durburz__interphase");
		const submodules = facts.submodules?.ok ? facts.submodules.value : [];
		expect(submodules.map((s) => [s.path, s.url, s.repo?.ok])).toEqual([
			[
				"lib/bfrigon_kicad-library",
				"https://github.com/bfrigon/kicad-library.git",
				true,
			],
			[
				"lib/durburz_kicad_lib",
				"https://github.com/Durburz/kicad_lib.git",
				true,
			],
			["lib/oyvindt_kicadlib", "https://github.com/oyvindt/kicadlib.git", true],
		]);
		expect(transport.unrecorded).toEqual([]);
	});

	it("with a token makes exactly the estimated requests when the repository has submodules", async () => {
		const { facts, transport } = await gatherRecorded(
			"Durburz__interphase",
			{},
			true,
		);
		// One file besides .gitmodules: the KiCad 5 schematic.
		const estimate = estimateRequests(
			facts.submission,
			facts.types.chosen,
			1,
			3,
		);
		expect(api(transport.requested)).toHaveLength(estimate.api - 1);
		expect(raw(transport.requested)).toHaveLength(estimate.files);
	});

	it("reads no submodule file for a repository without submodules", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		expect(facts.submodules?.ok && facts.submodules.value).toEqual([]);
		expect(transport.requested.some((url) => url.endsWith(".gitmodules"))).toBe(
			false,
		);
	});

	it("a recorded repository the person was not sure of has no detected type and is still read in full", async () => {
		const { facts } = await gatherRecorded("SydX-pages__tuido");
		expect(facts.types).toMatchObject({
			detected: [],
			chosen: [],
			confidence: "low",
		});
		expect(facts.commits?.ok).toBe(true);
	});
});

// The cases below are synthetic: responses written by hand to reach states no recorded repository shows.
describe("gather on synthetic responses", () => {
	const answer = (
		url: string,
		body: unknown,
		status = 200,
		headers: Record<string, string> = {},
	): Recorded => ({
		url,
		status,
		headers,
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
	const repository = (name = "r") =>
		answer(repoUrl("o", name), {
			full_name: `o/${name}`,
			name,
			owner: { login: "o" },
			default_branch: "main",
			html_url: `https://github.com/o/${name}`,
		});
	const emptyTree = answer(treeUrl("o", "r", "main"), {
		tree: [],
		truncated: false,
	});

	it("a Code URL that is not a link gives unavailable facts and no request at all", async () => {
		const transport = FixtureTransport.fromRecordings([]);
		const facts = await gather(submissionFor("my cool project"), transport, {
			now: clock,
		});
		expect(transport.requested).toEqual([]);
		expect(facts.code.ok).toBe(false);
		for (const key of [
			"repo",
			"tree",
			"readme",
			"languages",
			"files",
		] as const) {
			const fact = facts[key];
			expect(fact?.ok === false && fact.why.reason, key).toBe("invalid-link");
		}
		expect(facts.commits?.ok).toBe(false);
	});

	it.each([
		["", "no Playable URL was given"],
		["my cool game", "not a web address"],
		["mygame.example.com", "no https:// in front"],
		["javascript:alert(1)", "not an http or https link"],
		["localhost:3000", "no https:// in front"],
		["https://exa mple.com", "not a web address"],
		["http://localhost:3000/", "local or private address"],
		["http://192.168.1.20/app", "local or private address"],
		["http://[::1]:8080/", "local or private address"],
		["https://intranet/app", "local or private address"],
		["https://printer.local/", "local or private address"],
	])(
		"a Playable URL of %j is not asked: no request, and the reason says why",
		async (playableUrl, reason) => {
			const transport = FixtureTransport.fromRecordings([]);
			const facts = await gather(
				submissionFor("my cool project", { playableUrl }),
				transport,
				{ now: clock },
			);
			expect(transport.requested).toEqual([]);
			expect(facts.playable?.ok).toBe(false);
			const why = facts.playable?.ok === false ? facts.playable.why : undefined;
			expect(why?.reason).toBe("invalid-link");
			expect(why?.reason === "invalid-link" && why.detail).toContain(reason);
		},
	);

	it("a Playable site that cannot be reached is an unavailable fact and leaves the GitHub facts alone", async () => {
		const transport = FixtureTransport.fromRecordings([
			repository(),
			emptyTree,
			answer(readmeUrl("o", "r"), "# r"),
			answer(languagesUrl("o", "r"), {}),
			answer(commitsUrl("o", "r"), []),
			{
				...answer("https://down.example.com/", ""),
				error: { reason: "network", detail: "ENOTFOUND" },
			},
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r", {
				playableUrl: "https://down.example.com/",
			}),
			transport,
			{ now: clock },
		);
		expect(facts.playable).toMatchObject({
			ok: false,
			why: { reason: "network", detail: "ENOTFOUND" },
		});
		expect(facts.readme?.ok).toBe(true);
		expect(transport.unrecorded).toEqual([]);
	});

	it("GitHub's rate limit does not stop the probe of the Playable URL", async () => {
		const reset = Math.floor(Date.parse("2026-12-12T13:00:00Z") / 1000);
		const transport = FixtureTransport.fromRecordings([
			repository(),
			answer(treeUrl("o", "r", "main"), { message: "rate limit" }, 403, {
				"x-ratelimit-limit": "60",
				"x-ratelimit-remaining": "0",
				"x-ratelimit-reset": String(reset),
			}),
			answer("https://app.example.com/", "<title>Hi</title>", 200, {
				"content-type": "text/html",
			}),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r", {
				playableUrl: "https://app.example.com/",
			}),
			transport,
			{ now: clock, concurrency: 1 },
		);
		expect(facts.tree?.ok === false && facts.tree.why.reason).toBe(
			"rate-limited",
		);
		expect(facts.playable?.ok && facts.playable.value).toMatchObject({
			readable: true,
			status: 200,
		});
		expect(transport.requested).toContain("https://app.example.com/");
	});

	it("a repository that is not found still probes the Playable URL, with the one GitHub request", async () => {
		const transport = FixtureTransport.fromRecordings([
			answer(repoUrl("o", "r"), { message: "Not Found" }, 404),
			answer("https://app.example.com/", "x", 200),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r", {
				playableUrl: "https://app.example.com/",
			}),
			transport,
			{ now: clock },
		);
		expect(facts.playable?.ok).toBe(true);
		expect(new Set(transport.requested)).toEqual(
			new Set([repoUrl("o", "r"), "https://app.example.com/"]),
		);
	});

	it("a repository on a host with no client is explained, not fetched", async () => {
		const transport = FixtureTransport.fromRecordings([]);
		const facts = await gather(
			submissionFor("https://bitbucket.org/group/project"),
			transport,
			{ now: clock },
		);
		expect(transport.requested).toEqual([]);
		expect(facts.repo?.ok === false && facts.repo.why).toEqual({
			reason: "unsupported-host",
			host: "bitbucket.org",
		});
	});

	it("a repository that is not found makes one request, and every other fact says the same", async () => {
		const transport = FixtureTransport.fromRecordings([
			answer(repoUrl("o", "r"), { message: "Not Found" }, 404),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r"),
			transport,
			{ now: clock },
		);
		expect(transport.requested).toEqual([repoUrl("o", "r")]);
		for (const key of [
			"repo",
			"tree",
			"readme",
			"languages",
			"files",
			"commits",
		] as const) {
			const fact = facts[key];
			expect(fact?.ok === false && fact.why, key).toEqual({
				reason: "not-found",
			});
		}
	});

	it("stops asking once the rate limit is reached, and says when it resets", async () => {
		const reset = Math.floor(Date.parse("2026-12-12T13:00:00Z") / 1000);
		const transport = FixtureTransport.fromRecordings([
			repository(),
			answer(treeUrl("o", "r", "main"), { message: "rate limit" }, 403, {
				"x-ratelimit-limit": "60",
				"x-ratelimit-remaining": "0",
				"x-ratelimit-reset": String(reset),
			}),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r"),
			transport,
			{ now: clock, concurrency: 1 },
		);
		const stopped = {
			reason: "rate-limited",
			resetAt: "2026-12-12T13:00:00.000Z",
		};
		expect(facts.tree?.ok === false && facts.tree.why).toEqual(stopped);
		expect(facts.readme?.ok === false && facts.readme.why).toEqual(stopped);
		expect(facts.languages?.ok === false && facts.languages.why).toEqual(
			stopped,
		);
		expect(facts.commits?.ok === false && facts.commits.why).toEqual(stopped);
		expect(transport.requested).toEqual([
			repoUrl("o", "r"),
			treeUrl("o", "r", "main"),
		]);
		expect(facts.rateLimit).toEqual({
			limit: 60,
			remaining: 0,
			resetAt: "2026-12-12T13:00:00.000Z",
		});
	});

	it("reads a pull request and its files for a contribution", async () => {
		const transport = FixtureTransport.fromRecordings([
			repository(),
			emptyTree,
			answer(readmeUrl("o", "r"), "# r"),
			answer(languagesUrl("o", "r"), {}),
			answer(pullUrl("o", "r", 7), {
				number: 7,
				title: "Fix it",
				state: "open",
				base: { repo: { full_name: "o/r" } },
			}),
			answer(pullFilesUrl("o", "r", 7), [{ filename: "a.txt" }]),
			answer(commitsUrl("o", "r"), []),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r/pull/7"),
			transport,
			{ now: clock },
		);
		expect(facts.types.chosen).toEqual(["contribution"]);
		expect(facts.pull?.ok).toBe(true);
		expect(facts.pullFiles?.ok && facts.pullFiles.value.paths).toEqual([
			"a.txt",
		]);
		expect(transport.unrecorded).toEqual([]);
	});

	it("a contribution override on a Code URL that is no pull request explains the missing pull request", async () => {
		const transport = FixtureTransport.fromRecordings([
			repository(),
			emptyTree,
			answer(readmeUrl("o", "r"), "# r"),
			answer(languagesUrl("o", "r"), {}),
			answer(commitsUrl("o", "r"), []),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r", { types: ["contribution"] }),
			transport,
			{ now: clock },
		);
		expect(facts.pull?.ok === false && facts.pull.why.reason).toBe(
			"invalid-link",
		);
		expect(facts.pullFiles?.ok).toBe(false);
	});

	describe("git submodules", () => {
		const submodule = (i: number, host = "github.com/p") =>
			`[submodule "lib/s${i}"]\n\tpath = lib/s${i}\n\turl = https://${host}/s${i}.git\n`;
		const treeOfSubmodules = (count: number) =>
			answer(treeUrl("o", "r", "main"), {
				tree: Array.from({ length: count }, (_, i) => ({
					path: `lib/s${i}`,
					type: "commit",
				})),
				truncated: false,
			});
		const publicRepo = (name: string) =>
			answer(repoUrl("p", name), {
				full_name: `p/${name}`,
				name,
				owner: { login: "p" },
				default_branch: "main",
				html_url: `https://github.com/p/${name}`,
			});
		const base = (count: number, gitmodules: Recorded | undefined) => [
			repository(),
			treeOfSubmodules(count),
			answer(readmeUrl("o", "r"), "# r"),
			answer(languagesUrl("o", "r"), {}),
			answer(commitsUrl("o", "r"), []),
			...(gitmodules ? [gitmodules] : []),
		];
		const gatherWith = (recordings: Recorded[]) => {
			const transport = FixtureTransport.fromRecordings(recordings);
			return gather(
				submissionFor("https://github.com/o/r", { types: ["hardware"] }),
				transport,
				{ now: clock },
			).then((facts) => ({
				facts,
				transport,
				found: facts.submodules?.ok ? facts.submodules.value : [],
			}));
		};
		const gitmodulesFile = (text: string) =>
			answer(rawUrl("o", "r", "main", ".gitmodules"), text);

		it("looks up only the first few, and lists the rest with their address", async () => {
			const text = [0, 1, 2, 3, 4, 5, 6].map((i) => submodule(i)).join("");
			const { found, transport } = await gatherWith([
				...base(7, gitmodulesFile(text)),
				...[0, 1, 2, 3, 4].map((i) => publicRepo(`s${i}`)),
			]);
			expect(found).toHaveLength(7);
			expect(found.slice(0, 5).every((s) => s.repo?.ok)).toBe(true);
			expect(found.slice(5).map((s) => [s.url, s.repo])).toEqual([
				["https://github.com/p/s5.git", undefined],
				["https://github.com/p/s6.git", undefined],
			]);
			expect(transport.requested).not.toContain(repoUrl("p", "s5"));
		});

		it("a submodule that is private or missing is a failed lookup with the reason", async () => {
			const { found } = await gatherWith([
				...base(2, gitmodulesFile(submodule(0) + submodule(1))),
				answer(repoUrl("p", "s0"), { message: "Not Found" }, 404),
				publicRepo("s1"),
			]);
			const first = found[0]?.repo;
			expect(first?.ok === false && first.why).toEqual({ reason: "not-found" });
			expect(found[1]?.repo?.ok).toBe(true);
		});

		it("a repository with no .gitmodules lists its submodules without an address and looks none up", async () => {
			const { found, transport } = await gatherWith(
				base(2, answer(rawUrl("o", "r", "main", ".gitmodules"), "", 404)),
			);
			expect(found).toEqual([{ path: "lib/s0" }, { path: "lib/s1" }]);
			expect(api(transport.requested).some((url) => url.includes("/p/"))).toBe(
				false,
			);
		});

		it("a submodule on another host is listed and not looked up", async () => {
			const { found, transport } = await gatherWith(
				base(1, gitmodulesFile(submodule(0, "gitlab.com/p"))),
			);
			expect(found).toEqual([
				{ path: "lib/s0", url: "https://gitlab.com/p/s0.git" },
			]);
			expect(transport.requested).toHaveLength(
				base(1, gitmodulesFile("")).length,
			);
		});

		it("a .gitmodules that cannot be read for another reason makes the whole fact unavailable", async () => {
			const { facts } = await gatherWith(
				base(1, answer(rawUrl("o", "r", "main", ".gitmodules"), "", 403)),
			);
			expect(facts.submodules?.ok).toBe(false);
		});
	});

	it("reads each manifest the tree names, and keeps a file that cannot be read as its own explained failure", async () => {
		const transport = FixtureTransport.fromRecordings([
			repository(),
			answer(treeUrl("o", "r", "main"), {
				tree: [
					{ path: "package.json", type: "blob" },
					{ path: "server/package.json", type: "blob" },
				],
				truncated: false,
			}),
			answer(readmeUrl("o", "r"), "# r"),
			answer(languagesUrl("o", "r"), {}),
			answer(rawUrl("o", "r", "main", "package.json"), '{"bin":"x"}'),
			answer(rawUrl("o", "r", "main", "server/package.json"), "", 404),
			answer(commitsUrl("o", "r"), []),
			answer(releasesUrl("o", "r"), []),
		]);
		const facts = await gather(
			submissionFor("https://github.com/o/r"),
			transport,
			{ now: clock },
		);
		const files = facts.files?.ok ? facts.files.value : {};
		expect(files["package.json"]).toMatchObject({ ok: true });
		expect(files["server/package.json"]).toEqual({
			ok: false,
			why: { reason: "not-found" },
		});
	});

	describe("the license file", () => {
		const licensed = (spdx: string | null) =>
			answer(repoUrl("o", "r"), {
				full_name: "o/r",
				name: "r",
				owner: { login: "o" },
				default_branch: "main",
				html_url: "https://github.com/o/r",
				license: spdx === null ? null : { spdx_id: spdx },
			});
		const treeWith = (...paths: string[]) =>
			answer(treeUrl("o", "r", "main"), {
				tree: paths.map((path) => ({ path, type: "blob", size: 10 })),
				truncated: false,
			});
		const gatherLicense = async (repo: Recorded, tree: Recorded) => {
			const transport = FixtureTransport.fromRecordings([
				repo,
				tree,
				answer(readmeUrl("o", "r"), "# r"),
				answer(languagesUrl("o", "r"), {}),
				answer(commitsUrl("o", "r"), []),
				answer(rawUrl("o", "r", "main", "LICENSE"), "All rights reserved."),
			]);
			const facts = await gather(
				submissionFor("https://github.com/o/r"),
				transport,
				{
					now: clock,
				},
			);
			return { facts, transport };
		};

		it("is read when GitHub named no license, as one raw file", async () => {
			const { facts, transport } = await gatherLicense(
				licensed(null),
				treeWith("README.md", "LICENSE"),
			);
			expect(facts.licenseText).toMatchObject({
				ok: true,
				value: { LICENSE: { ok: true, text: "All rights reserved." } },
			});
			expect(raw(transport.requested)).toEqual([
				rawUrl("o", "r", "main", "LICENSE"),
			]);
			// One more file, none against the API limit: the estimate counts it as a file.
			expect(raw(transport.requested)).toHaveLength(
				estimateRequests(facts.submission, facts.types.chosen, 1).files,
			);
			expect(transport.unrecorded).toEqual([]);
		});

		it("is not read when GitHub named the license", async () => {
			const { facts, transport } = await gatherLicense(
				licensed("MIT"),
				treeWith("README.md", "LICENSE"),
			);
			expect(facts.licenseText).toMatchObject({ ok: true, value: {} });
			expect(raw(transport.requested)).toEqual([]);
		});

		it("is not read when there is no license file", async () => {
			const { facts, transport } = await gatherLicense(
				licensed(null),
				treeWith("README.md", "src/license.ts"),
			);
			expect(facts.licenseText).toMatchObject({ ok: true, value: {} });
			expect(raw(transport.requested)).toEqual([]);
		});
	});
});

describe("gather when something unforeseen throws", () => {
	it("leaves no unhandled rejection from the probe it had already started", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const unhandled: unknown[] = [];
		const listen = (reason: unknown) => unhandled.push(reason);
		process.on("unhandledRejection", listen);
		try {
			const broken = gather(
				submissionFor("https://github.com/pod4g/hiper", {
					playableUrl: livePage,
				}),
				transport,
				{
					now: () => {
						throw new Error("the clock broke");
					},
				},
			);
			await expect(broken).rejects.toThrow("the clock broke");
			await new Promise((resolve) => setTimeout(resolve, 20));
		} finally {
			process.off("unhandledRejection", listen);
		}
		expect(unhandled).toEqual([]);
	});
});
