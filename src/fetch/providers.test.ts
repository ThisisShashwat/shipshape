// Synthetic: the Code URL results are made by hand (the parser is in a higher layer).
import { describe, expect, it } from "vitest";
import {
	type CodeProvider,
	type CodeUrlResult,
	readableProviders,
} from "../model/code-url.ts";
import { FixtureTransport } from "./fixture.ts";
import { githubClient } from "./github.ts";
import { providerFor } from "./providers.ts";

const transport = FixtureTransport.fromRecordings([]);
const github = githubClient(transport);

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
		expect(providerFor(repoOn("github", "github.com"), github, transport)).toBe(
			github,
		);
	});

	it("is a client of its own for a GitLab project and a Codeberg one", () => {
		const codeberg = providerFor(
			repoOn("codeberg", "codeberg.org"),
			github,
			transport,
		);
		expect(codeberg).toBeDefined();
		expect(codeberg).not.toBe(github);
		const gitlab = providerFor(
			repoOn("gitlab", "gitlab.com"),
			github,
			transport,
		);
		expect(gitlab).toBeDefined();
		expect(gitlab).not.toBe(github);
		expect(gitlab?.rateLimit()).toBeUndefined();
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
		expect(providerFor(code, github, transport)).toBeUndefined();
	});

	it("has a client for exactly the hosts the model says are read", () => {
		const providers: CodeProvider[] = [
			"github",
			"gitlab",
			"bitbucket",
			"codeberg",
			"sourcehut",
			"other",
		];
		const withClient = providers.filter(
			(provider) =>
				providerFor(
					repoOn(provider, `${provider}.example`),
					github,
					transport,
				) !== undefined,
		);
		expect(withClient).toEqual([...readableProviders]);
	});
});
