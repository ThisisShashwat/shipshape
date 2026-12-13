import type { ItchGame } from "../model/itch.ts";
import type { UrlClass } from "../model/url.ts";

/**
 * The game an itch.io link names, when it names one: `https://someone.itch.io/thing` and its
 * sub-pages (`/devlog`, `/comments`). A creator's page (`https://someone.itch.io/`) names no game,
 * and a link to anything else is not itch.io's.
 */
export function itchGame(link: UrlClass): ItchGame | undefined {
	const { creator, game } = link.ids;
	if (link.service !== "itch" || !creator || !game) return undefined;
	return { creator, game };
}
