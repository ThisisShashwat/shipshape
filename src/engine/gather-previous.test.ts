import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { commitsUrl, releasesUrl } from "../fetch/github-urls.ts";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";
import { gather } from "./gather.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

/** The submission of a recorded repository, with no Playable URL: only GitHub reads are made. */
const submissionOf = (slug: string, types?: ProjectType[]): Submission => {
	const [owner, repo] = slug.split("__");
	return {
		codeUrl: `https://github.com/${owner}/${repo}`,
		playableUrl: "",
		...(types === undefined ? {} : { types }),
	};
};

async function gatherRecorded(
	slug: string,
	types?: ProjectType[],
	previous?: Facts,
) {
	const transport = await loadFixtures([
		fixtureFolder(slug),
		pagesFolder,
		registriesFolder,
	]);
	const facts = await gather(submissionOf(slug, types), transport, {
		now: clock,
		...(previous === undefined ? {} : { previous }),
	});
	return { facts, transport };
}

/** Requests in a fixed order: reads that run at once finish in any order. */
const asked = (transport: { requested: string[] }) =>
	[...transport.requested].sort();

/** Facts without the rate limit, which is the state of the last answer and so depends on what was asked. */
const withoutRateLimit = ({ rateLimit: _, ...rest }: Facts) => rest;

const hiper = "pod4g__hiper";
const [owner, repo] = hiper.split("__") as [string, string];

describe("gather with the facts of an earlier check", () => {
	it("reads only the releases when the type changes from a web app to a command-line tool, and ends with the facts of a fresh check", async () => {
		const first = await gatherRecorded(hiper, ["web-app"]);
		const changed = await gatherRecorded(hiper, ["cli"], first.facts);
		const fresh = await gatherRecorded(hiper, ["cli"]);
		expect(first.facts.releases).toBeUndefined();
		expect(changed.transport.requested).toEqual([releasesUrl(owner, repo)]);
		expect(withoutRateLimit(changed.facts)).toEqual(
			withoutRateLimit(fresh.facts),
		);
		expect(changed.facts.types).toMatchObject({
			chosen: ["cli"],
			overridden: true,
		});
	});

	it("asks nothing when the same types are chosen again", async () => {
		const first = await gatherRecorded(hiper, ["cli"]);
		const again = await gatherRecorded(hiper, ["cli"], first.facts);
		expect(again.transport.requested).toEqual([]);
		expect(withoutRateLimit(again.facts)).toEqual(
			withoutRateLimit(first.facts),
		);
	});

	it("keeps the rate limit the earlier check last saw when it asks nothing", async () => {
		const first = await gatherRecorded(hiper, ["cli"]);
		const again = await gatherRecorded(hiper, ["cli"], first.facts);
		expect(first.facts.rateLimit).toBeDefined();
		expect(again.facts.rateLimit).toEqual(first.facts.rateLimit);
	});

	it("drops what the new types do not need, as a fresh check would not hold it", async () => {
		const library = await gatherRecorded("ednanf__react-swiftstacks", [
			"library",
		]);
		expect(library.facts.entry).toBeDefined();
		const changed = await gatherRecorded(
			"ednanf__react-swiftstacks",
			["web-app"],
			library.facts,
		);
		const fresh = await gatherRecorded("ednanf__react-swiftstacks", [
			"web-app",
		]);
		expect(changed.facts.entry).toBeUndefined();
		expect(changed.facts.docs).toBeUndefined();
		expect(withoutRateLimit(changed.facts)).toEqual(
			withoutRateLimit(fresh.facts),
		);
	});

	it("reads everything again for another project", async () => {
		const other = await gatherRecorded("SydX-pages__tuido", ["web-app"]);
		const first = await gatherRecorded(hiper, ["cli"], other.facts);
		const fresh = await gatherRecorded(hiper, ["cli"]);
		expect(asked(first.transport)).toEqual(asked(fresh.transport));
		expect(withoutRateLimit(first.facts)).toEqual(
			withoutRateLimit(fresh.facts),
		);
	});

	it("reads the repository again when one of its reads failed before", async () => {
		const earlier = await gatherRecorded(hiper, ["cli"]);
		const failed: Facts = {
			...earlier.facts,
			readme: {
				ok: false,
				why: { reason: "timeout" },
				source: { label: "README", url: "https://github.com/o/r", readAt: "" },
			},
		};
		const again = await gatherRecorded(hiper, ["cli"], failed);
		const fresh = await gatherRecorded(hiper, ["cli"]);
		expect(asked(again.transport)).toEqual(asked(fresh.transport));
		expect(again.facts.readme?.ok).toBe(true);
	});

	it("reads a fact again when it failed before, and keeps the ones that were read", async () => {
		const earlier = await gatherRecorded(hiper, ["cli"]);
		const failed: Facts = {
			...earlier.facts,
			commits: {
				ok: false,
				why: { reason: "timeout" },
				source: { label: "Commit history", url: "x", readAt: "" },
			},
		};
		const again = await gatherRecorded(hiper, ["cli"], failed);
		expect(again.facts.commits?.ok).toBe(true);
		expect(again.transport.requested).not.toContain(releasesUrl(owner, repo));
		expect(
			again.transport.requested.some((url) =>
				url.startsWith(commitsUrl(owner, repo).split("?")[0] ?? "x"),
			),
		).toBe(true);
	});
});
