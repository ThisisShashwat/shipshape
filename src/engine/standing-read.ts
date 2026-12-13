import { addressesIn } from "../analyse/addresses.ts";
import { discordInvites, standingTarget } from "../analyse/standing-target.ts";
import { getStanding } from "../fetch/standing.ts";
import type { Fact } from "../model/fact.ts";
import type { ReadmeFacts } from "../model/facts.ts";
import type { StandingRead, StandingTarget } from "../model/standing.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import { type Reader, readElsewhere } from "./reader.ts";

/**
 * What to ask: the Playable URL when it is a TestFlight, App Store, Play Store or Discord server
 * link, and for a bot the server invites its README and description give (a bot's test server).
 */
function targetsOf(
	submission: Submission,
	playableLink: UrlClass,
	readme: Fact<ReadmeFacts> | undefined,
	bot: boolean,
): StandingTarget[] {
	const own = standingTarget(playableLink, submission.playableUrl);
	const written = bot
		? discordInvites([
				...(readme?.ok
					? readme.value.summary.links.map((link) => link.url)
					: []),
				...addressesIn(submission.description ?? ""),
			])
		: [];
	return [own, ...written].filter(
		(target, at, all): target is StandingTarget =>
			target !== undefined &&
			all.findIndex((other) => other?.link === target.link) === at,
	);
}

/**
 * Ask each service about its link, one request each, at the same time and under the shared limit on
 * parallel reads. Nothing is asked when no link of theirs is found.
 */
export function readStandings(
	reader: Reader,
	submission: Submission,
	playableLink: UrlClass,
	readme: Fact<ReadmeFacts> | undefined,
	bot: boolean,
): Promise<StandingRead[] | undefined> {
	const targets = targetsOf(submission, playableLink, readme, bot);
	if (targets.length === 0) return Promise.resolve(undefined);
	return Promise.all(
		targets.map(async (target) => ({
			link: target.link,
			fact: await readElsewhere(reader, () =>
				getStanding(reader.transport, target, { now: reader.now }),
			),
		})),
	);
}
