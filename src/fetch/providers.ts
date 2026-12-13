import type { CodeUrlResult } from "../model/code-url.ts";
import type { GithubClient } from "./github.ts";
import type { RepoProvider } from "./provider.ts";

/**
 * The client for the host a Code URL names, or none when shipshape reads no repository there (a
 * link that is not a repository, or a host without a client yet). GitHub's own client is given in,
 * because a contribution and a submodule on GitHub need it whatever host the project is on.
 */
export function providerFor(
	code: CodeUrlResult,
	github: GithubClient,
): RepoProvider | undefined {
	if (!code.ok) return undefined;
	return code.value.provider === "github" ? github : undefined;
}
