import type { Fact } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Standing } from "../model/standing.ts";

/** A link in one spelling: the address as the URL parser writes it, so `https://Discord.gg/x/` and `https://discord.gg/x/` are one. */
const spelled = (link: string): string => {
	try {
		return new URL(link).href;
	} catch {
		return link.trim();
	}
};

/** What the service said about a link when it was asked, or nothing when it was not (no reader for the link, or a rule that did not need it). */
export const standingOf = (
	facts: Facts,
	link: string,
): Fact<Standing> | undefined =>
	facts.standings?.find((read) => spelled(read.link) === spelled(link))?.fact;
