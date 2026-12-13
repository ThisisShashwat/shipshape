import { itchGame } from "../analyse/itch-target.ts";
import type { Fact } from "../model/fact.ts";
import type { ItchListing } from "../model/itch.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import type { UrlClass } from "../model/url.ts";
import { type Reader, readElsewhere } from "./reader.ts";

/** The reader of itch.io's data: a file of its own, fetched the first time an itch.io game is checked in a browser. */
const itchReader = onceLoaded(() => import("../fetch/itch.ts"));

/**
 * Ask itch.io's public data about the game an itch.io Playable URL names, when the page itself is
 * out of reach: only a browser, which may not read itch.io's pages but may read this (measured,
 * `src/catalogue/cors.ts`). The command line reads the page and needs no second request. A link to
 * anything else, or to a creator's page, is not asked. Not a GitHub read: no rate limit stops it. A
 * reader that cannot be fetched is an `EngineLoadError`, like any file of the engine.
 */
export function readItchListing(
	reader: Reader,
	link: UrlClass,
): Promise<Fact<ItchListing>> | undefined {
	const target = itchGame(link);
	if (target === undefined || reader.transport.kind !== "browser") {
		return undefined;
	}
	return readElsewhere(reader, async () =>
		(await itchReader.load()).getItchListing(reader.transport, target, {
			now: reader.now,
		}),
	);
}
