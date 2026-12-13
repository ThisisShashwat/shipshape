import type { CodeUrlResult } from "../model/code-url.ts";
import { forgejoClient } from "./forgejo.ts";
import type { GithubClient } from "./github.ts";
import { gitlabClient } from "./gitlab.ts";
import type { RepoProvider } from "./provider.ts";
import type { Transport } from "./transport.ts";

/**
 * The client for the host a Code URL names, or none when shipshape reads no repository there (a
 * link that is not a repository, or a host without a client). GitHub's own client is given in,
 * because a contribution and a submodule on GitHub need it whatever host the project is on. The
 * hosts with a client are `readableProviders` in the model.
 */
export function providerFor(
	code: CodeUrlResult,
	github: GithubClient,
	transport: Transport,
	options: { now?: () => Date } = {},
): RepoProvider | undefined {
	if (!code.ok) return undefined;
	switch (code.value.provider) {
		case "github":
			return github;
		case "gitlab":
			return gitlabClient(transport, options);
		case "codeberg":
			return forgejoClient(transport, options);
		default:
			return undefined;
	}
}
