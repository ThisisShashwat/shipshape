import { itchGame } from "../analyse/itch-target.ts";
import { getItchListing } from "../fetch/itch.ts";
import type { Fact } from "../model/fact.ts";
import type { ItchListing } from "../model/itch.ts";
import type { UrlClass } from "../model/url.ts";
import { type Reader, readElsewhere } from "./reader.ts";

/**
 * Ask itch.io's public data about the game an itch.io Playable URL names, when the page itself is
 * out of reach: only a browser, which may not read itch.io's pages but may read this (measured,
 * `src/catalogue/cors.ts`). The command line reads the page and needs no second request. A link to
 * anything else, or to a creator's page, is not asked. Not a GitHub read: no rate limit stops it.
 */
export function readItchListing(
	reader: Reader,
	link: UrlClass,
): Promise<Fact<ItchListing>> | undefined {
	const target = itchGame(link);
	if (target === undefined || reader.transport.kind !== "browser") {
		return undefined;
	}
	return readElsewhere(reader, () =>
		getItchListing(reader.transport, target, { now: reader.now }),
	);
}
