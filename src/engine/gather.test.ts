import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import { fixtureFolder, loadFixture } from "../fetch/fixture-disk.ts";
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

const clock = () => new Date("2026-12-12T12:00:00Z");

function submissionFor(
	codeUrl: string,
	more: Partial<Submission> = {},
): Submission {
	return { codeUrl, playableUrl: "https://example.com/play", ...more };
}

async function gatherRecorded(slug: string, more: Partial<Submission> = {}) {
	const transport = await loadFixture(fixtureFolder(slug));
	const [owner, repo] = slug.split("__");
	const facts = await gather(
		submissionFor(`https://github.com/${owner}/${repo}`, more),
		transport,
		{ now: clock },
	);
	return { facts, transport };
}

const api = (urls: string[]) =>
	urls.filter((url) => url.startsWith("https://api.github.com/"));
const raw = (urls: string[]) =>
	urls.filter((url) => url.startsWith("https://raw.githubusercontent.com/"));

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

	it("makes exactly the estimated requests, one fewer for a short history", async () => {
		const { facts, transport } = await gatherRecorded("pod4g__hiper");
		const estimate = estimateRequests(facts.submission, facts.types.chosen, 1);
		expect(api(transport.requested)).toHaveLength(estimate.api - 1);
		expect(raw(transport.requested)).toHaveLength(estimate.files);
	});

	it("does not read releases for a type whose rules do not use them", async () => {
		const { transport } = await gatherRecorded("ednanf__react-swiftstacks");
		expect(transport.requested).not.toContain(
			releasesUrl("ednanf", "react-swiftstacks"),
		);
	});

	it("a hardware project reads no manifests and no releases", async () => {
		const { facts, transport } = await gatherRecorded("Durburz__interphase");
		expect(facts.types.chosen).toEqual(["hardware"]);
		expect(facts.files?.ok && facts.files.value).toEqual({});
		expect(raw(transport.requested)).toEqual([]);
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

	it("a repository on another provider is explained, not fetched", async () => {
		const transport = FixtureTransport.fromRecordings([]);
		const facts = await gather(
			submissionFor("https://gitlab.com/group/project"),
			transport,
			{ now: clock },
		);
		expect(transport.requested).toEqual([]);
		expect(facts.repo?.ok === false && facts.repo.why).toEqual({
			reason: "unsupported-host",
			host: "gitlab.com",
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
});
