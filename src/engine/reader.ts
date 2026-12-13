import type { GithubClient } from "../fetch/github.ts";
import type { RepoProvider } from "../fetch/provider.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { RateLimit, RepoFacts } from "../model/github.ts";
import type { Limiter } from "./pool.ts";
import { type FactLabel, unavailable } from "./unavailable.ts";

/** What every read needs: the client, the shared limit on parallel reads, the clock, and the rate-limit stop. */
export type Reader = {
	/** The client of the host the Code URL is on: every read of the repository goes through it. */
	host: RepoProvider;
	/** GitHub's own client: the pull request of a contribution, and a submodule that is on GitHub whatever host the project is on. */
	github: GithubClient;
	/** For reads that are not GitHub's: the Playable URL's own site. */
	transport: Transport;
	run: Limiter;
	now: () => Date;
	/** Set once GitHub says the limit is used up: nothing more is asked after that. */
	stopped: { why?: Why };
};

export const at = (label: string, url: string): FactLabel => ({ label, url });

/** The rate limit as a reason, while it is still in force. */
function limitInForce(
	limit: RateLimit | undefined,
	now: Date,
): Why | undefined {
	if (!limit || limit.remaining > 0 || new Date(limit.resetAt) <= now) {
		return undefined;
	}
	return { reason: "rate-limited", resetAt: limit.resetAt };
}

/**
 * One read, under the shared limit on parallel reads. Once the rate limit is reached nothing more is
 * asked: the read is skipped and the fact says why, with the reset time.
 */
export function read<T>(
	reader: Reader,
	label: FactLabel,
	ask: () => Promise<Fact<T>>,
): Promise<Fact<T>> {
	return reader.run(async () => {
		const stop =
			reader.stopped.why ?? limitInForce(reader.host.rateLimit(), reader.now());
		if (stop) return unavailable(stop, label, reader.now);
		const fact = await ask();
		if (!fact.ok && fact.why.reason === "rate-limited") {
			reader.stopped.why = fact.why;
		}
		return fact;
	});
}

/**
 * A read of something that is not GitHub (the Playable URL's own site): under the same limit on
 * parallel reads, but GitHub's rate limit neither stops it nor is set by it, because it uses none
 * of GitHub's quota.
 */
export function readElsewhere<T>(
	reader: Reader,
	ask: () => Promise<Fact<T>>,
): Promise<Fact<T>> {
	return reader.run(ask);
}

/** A read that needs the repository to have been read: if it was not, the fact carries the same reason. */
export function afterRepository<T>(
	reader: Reader,
	repo: Fact<RepoFacts>,
	label: string,
	ask: (repo: RepoFacts) => Promise<Fact<T>>,
): Promise<Fact<T>> {
	if (!repo.ok) {
		const here = at(label, repo.source.url);
		return Promise.resolve(unavailable(repo.why, here, reader.now));
	}
	return read(reader, at(label, repo.value.htmlUrl), () => ask(repo.value));
}
