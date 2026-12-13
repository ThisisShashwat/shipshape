import type { Fact } from "../model/fact.ts";
import type { ReadmeFacts } from "../model/facts.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import type { StandingRead } from "../model/standing.ts";
import type { Submission } from "../model/submission.ts";
import type { UrlClass } from "../model/url.ts";
import type { Reader } from "./reader.ts";

/** The code that picks the links and asks TestFlight, the stores and Discord: a file of its own, fetched the first time a link of theirs is checked. */
const standingReader = onceLoaded(() => import("./standing-read.ts"));

/** The links that `classifyUrl` names by these services are the ones the reader asks about. */
const asked = new Set([
	"testflight",
	"app-store",
	"play-store",
	"discord-server-invite",
	"chrome-web-store",
	"steam-workshop",
	"roblox",
]);

/**
 * Ask TestFlight, Apple's lookup, Google Play, Discord, the Chrome Web Store, the Steam Workshop or
 * Roblox about the Playable URL when it is a link of theirs, and for a bot about the Discord invites
 * its README and description give. Nothing is
 * fetched or asked for any other project. Not a GitHub read: no rate limit stops it, and it counts
 * against none. A reader that cannot be fetched is an `EngineLoadError`, like any file of the engine.
 */
export async function readStandings(
	reader: Reader,
	submission: Submission,
	playableLink: UrlClass,
	readme: Fact<ReadmeFacts> | undefined,
	bot: boolean,
): Promise<StandingRead[] | undefined> {
	const inviteWords = `${readme?.ok ? readme.value.text : ""} ${submission.description ?? ""}`;
	if (
		!asked.has(playableLink.service ?? "") &&
		!(bot && /discord/i.test(inviteWords))
	) {
		return undefined;
	}
	return (await standingReader.load()).readStandings(
		reader,
		submission,
		playableLink,
		readme,
		bot,
	);
}
