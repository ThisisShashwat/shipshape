/** A game on itch.io, as its address names it: `https://<creator>.itch.io/<game>`. */
export type ItchGame = { creator: string; game: string };

/**
 * What itch.io's public data for one game says (`<creator>.itch.io/<game>/data.json`): the one
 * address of itch.io that a browser may read (`src/catalogue/cors.ts`). It tells that the game
 * exists and a few facts about it, and nothing about browser play, downloads or the description.
 * "No such game" and "no such creator" are answers, not failures to read.
 */
export type ItchListing =
	| {
			found: true;
			title: string;
			/** As itch.io writes it: `$0.00` for a free game. */
			price?: string;
	  }
	| {
			found: false;
			/** Which part of the address itch.io does not know. */
			missing: "game" | "creator";
	  };
