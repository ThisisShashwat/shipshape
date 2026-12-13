import { addressesIn } from "../analyse/addresses.ts";
import { discordInvites, standingTarget } from "../analyse/standing-target.ts";
import { getStanding } from "../fetch/standing.ts";
import type { Fact } from "../model/fact.ts";
import type { ReadmeFacts } from "../model/facts.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import {
	type CoreTarget,
	isMoreTarget,
	moreLabels,
	type Standing,
	type StandingRead,
	type StandingTarget,
} from "../model/standing.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import { type Reader, readElsewhere } from "./reader.ts";

/** The readers of the services only the command line asks: a file a browser never fetches. */
const moreReader = onceLoaded(() => import("../fetch/standing-more.ts"));

/**
 * What to ask: the Playable URL when it is a link of one of the services, and for a bot the server
 * invites its README and description give (a bot's test server).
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

/** One service's answer. A browser is not asked about the services it may not read, and does not fetch their readers. */
async function standingOf(
	reader: Reader,
	target: StandingTarget,
): Promise<Fact<Standing>> {
	const options = { now: reader.now };
	if (!isMoreTarget(target)) {
		return getStanding(reader.transport, target as CoreTarget, options);
	}
	if (reader.transport.kind === "browser") {
		return {
			ok: false,
			why: { reason: "browser-cors" },
			source: {
				label: moreLabels[target.service],
				url: target.link,
				readAt: reader.now().toISOString(),
			},
		};
	}
	return (await moreReader.load()).getMoreStanding(
		reader.transport,
		target,
		options,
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
			fact: await readElsewhere(reader, () => standingOf(reader, target)),
		})),
	);
}
