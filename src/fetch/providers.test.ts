// Synthetic: the Code URL results are made by hand (the parser is in a higher layer).
import { describe, expect, it } from "vitest";
import type { CodeProvider, CodeUrlResult } from "../model/code-url.ts";
import { FixtureTransport } from "./fixture.ts";
import { githubClient } from "./github.ts";
import { providerFor } from "./providers.ts";

const github = githubClient(FixtureTransport.fromRecordings([]));

const repoOn = (provider: CodeProvider, host: string): CodeUrlResult => ({
	ok: true,
	value: {
		provider,
		host,
		owner: "o",
		name: "r",
		url: `https://${host}/o/r`,
		notes: [],
	},
});

describe("providerFor", () => {
	it("is GitHub's own client for a GitHub repository", () => {
		expect(providerFor(repoOn("github", "github.com"), github)).toBe(github);
	});

	it.each([
		["a host with no client", repoOn("bitbucket", "bitbucket.org")],
		[
			"a host that is not a known code host",
			repoOn("other", "git.example.org"),
		],
		[
			"a link that is not a repository",
			{ ok: false, problem: "profile" } as CodeUrlResult,
		],
	])("is nothing for %s", (_, code) => {
		expect(providerFor(code, github)).toBeUndefined();
	});
});
