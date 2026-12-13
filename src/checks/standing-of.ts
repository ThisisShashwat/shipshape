import { whyText } from "../catalogue/why-text.ts";
import type { Fact } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence } from "../model/outcome.ts";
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

/** What the service said as one line of evidence: its words, or why there are none. */
export const standingSaid = (read: Fact<Standing> | undefined): string =>
	read === undefined
		? "not asked: shipshape has no way to read this kind of link"
		: read.ok
			? read.value.said
			: `not read (${whyText(read.why)})`;

/** The rows of a rule's evidence with what the service said added last, as a link to where it was said when it was read. */
export function withStanding(
	rows: readonly [string, string][],
	label: string,
	read: Fact<Standing> | undefined,
): Evidence[] {
	return [
		...rows.map(([name, value]): Evidence => ({ label: name, value })),
		{
			label,
			value: standingSaid(read),
			...(read?.ok ? { source: read.source } : {}),
		},
	];
}
