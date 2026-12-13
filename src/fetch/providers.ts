import type { CodeUrlResult } from "../model/code-url.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import type { GithubClient } from "./github.ts";
import type { RepoProvider } from "./provider.ts";
import type { Transport } from "./transport.ts";

/** The file with the clients of the hosts other than GitHub: fetched the first time a project on one of them is checked. */
const hostClients = onceLoaded(() => import("./host-clients.ts"));

/**
 * The client for the host a Code URL names, or none when shipshape reads no repository there (a
 * link that is not a repository, or a host without a client). GitHub's own client is given in,
 * because a contribution and a submodule on GitHub need it whatever host the project is on, and it
 * is the only client in the engine file: the others are fetched when a project on their host is
 * checked (a file that cannot be fetched is an `EngineLoadError`). The hosts with a client are
 * `readableProviders` in the model.
 */
export async function providerFor(
	code: CodeUrlResult,
	github: GithubClient,
	transport: Transport,
	options: { now?: () => Date } = {},
): Promise<RepoProvider | undefined> {
	if (!code.ok) return undefined;
	switch (code.value.provider) {
		case "github":
			return github;
		case "gitlab":
			return (await hostClients.load()).gitlabClient(transport, options);
		case "codeberg":
			return (await hostClients.load()).forgejoClient(transport, options);
		default:
			return undefined;
	}
}
