import type { Fact, Source, Why } from "../model/fact.ts";
import type { ItchGame, ItchListing } from "../model/itch.ts";
import { type Transport, whyFromStatus } from "./transport.ts";

export type ItchOptions = {
	/** The clock, for `readAt` (tests fix it). */
	now?: () => Date;
};

const service = "itch.io";
/** The data of a game is a few hundred characters; this is generous, and a longer answer is not game data. */
const mostBytes = 64 * 1024;

const encode = encodeURIComponent;

/** The page a person opens to look at the game themselves. */
export const itchGamePage = ({ creator, game }: ItchGame): string =>
	`https://${creator}.itch.io/${encode(game)}`;

/** The address of the game's public data, the one itch.io answer a browser may read. */
export const itchDataAddress = (target: ItchGame): string =>
	`${itchGamePage(target)}/data.json`;

/**
 * Said when a browser's request for the data failed: that address was readable when measured
 * (`src/catalogue/cors.ts`), so a failure is not "the browser is not allowed". The likeliest cause
 * is itch.io limiting how fast it is asked, whose refusal carries no permission to be read (the
 * browser transport paces its requests to itch.io, which makes a refusal rare, not impossible).
 */
const didNotCome: Why = {
	reason: "network",
	detail:
		"itch.io's data for the game did not come back: the browser may be offline, itch.io may be limiting how fast it is asked (its refusals cannot be read by a browser), or something blocked the request",
};
const notGameData: Why = {
	reason: "network",
	detail: "itch.io answered with something that is not data about a game",
};

/** What `{"errors":["invalid game"]}` and `{"errors":["invalid user"]}` say is missing. */
function missingOf(json: unknown): "game" | "creator" | undefined {
	const errors = (json as { errors?: unknown } | null)?.errors;
	if (!Array.isArray(errors)) return undefined;
	if (errors.includes("invalid game")) return "game";
	if (errors.includes("invalid user")) return "creator";
	return undefined;
}

function listingOf(json: unknown): ItchListing | undefined {
	const data = json as { title?: unknown; price?: unknown } | null;
	if (typeof data?.title !== "string" || data.title === "") return undefined;
	return {
		found: true,
		title: data.title,
		...(typeof data.price === "string" ? { price: data.price } : {}),
	};
}

function parse(body: string): unknown {
	try {
		return JSON.parse(body);
	} catch {
		return undefined;
	}
}

/**
 * Ask itch.io's public data for a game. A game or a creator that is not there is an answer
 * (`found: false`); a limit, a refusal or an answer that is not game data is an unavailable fact
 * with its reason, a browser that could not get the answer included. One request.
 */
export async function getItchListing(
	transport: Transport,
	target: ItchGame,
	options: ItchOptions = {},
): Promise<Fact<ItchListing>> {
	const now = options.now ?? (() => new Date());
	const source = (): Source => ({
		label: "itch.io's data for the game",
		url: itchGamePage(target),
		readAt: now().toISOString(),
	});
	const reply = await transport.get(itchDataAddress(target), {
		headers: { accept: "application/json" },
		maxBytes: mostBytes,
	});
	if (!reply.readable) {
		const why = reply.why.reason === "browser-cors" ? didNotCome : reply.why;
		return { ok: false, why, source: source() };
	}
	const refusal = (why: Why): Fact<ItchListing> => ({
		ok: false,
		why,
		source: source(),
	});
	if (reply.truncated) return refusal({ reason: "too-large" });
	const json = parse(reply.body);
	if (reply.status === 200) {
		const listing = listingOf(json);
		return listing === undefined
			? refusal(notGameData)
			: { ok: true, value: listing, source: source() };
	}
	if (reply.status === 404) {
		const missing = missingOf(json);
		return missing === undefined
			? refusal(notGameData)
			: { ok: true, value: { found: false, missing }, source: source() };
	}
	const why = whyFromStatus(reply.status, reply.headers, now().getTime());
	if (why === undefined) {
		return refusal({
			reason: "network",
			detail: `${service} answered ${reply.status}`,
		});
	}
	return refusal(why.reason === "rate-limited" ? { ...why, service } : why);
}
