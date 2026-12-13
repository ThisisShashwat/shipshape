import type { Fact } from "../model/fact.ts";
import {
	type MoreService,
	type MoreTarget,
	moreLabels,
	type Standing,
} from "../model/standing.ts";
import {
	askService,
	type Decided,
	type Definition,
	decoded,
	type Reply,
	type StandingOptions,
	titleOf,
} from "./standing.ts";
import { pageAccept, type Transport } from "./transport.ts";

/**
 * The Chrome Web Store's listing page: a listed extension has the store's title with its name, and
 * an id the store does not have gets the same page with the bare title (observed 2026-12-13: a 200
 * whose address is `/detail/empty-title/<id>`).
 */
function decideChrome(reply: Reply): Decided | undefined {
	if (reply.status === 404) {
		return {
			state: "missing",
			said: "The Chrome Web Store answered 404: there is no listing for this id",
		};
	}
	if (reply.status !== 200) return undefined;
	const title = decoded(titleOf(reply.body) ?? "");
	if (title === "Chrome Web Store") {
		return {
			state: "missing",
			said: "The Chrome Web Store has no listing for this id (it shows its empty page, with no extension's name)",
		};
	}
	const name = /^(.+) - Chrome Web Store$/s.exec(title)?.[1];
	return name === undefined
		? undefined
		: { state: "open", name, said: `The Chrome Web Store lists ${name}` };
}

/**
 * Steam's page for a Workshop item: an item anyone can see has the title `Steam Workshop::<name>`,
 * and an id with no item answers 500 with the bare title `Steam Workshop` (observed 2026-12-13).
 * Steam limits how fast it is asked: a 429 is its refusal and is not read here.
 */
function decideSteam(reply: Reply): Decided | undefined {
	const title = decoded(titleOf(reply.body) ?? "");
	if (reply.status === 200) {
		const name = /^Steam Workshop::(.+)$/s.exec(title)?.[1];
		return name === undefined
			? undefined
			: { state: "open", name, said: `The Steam Workshop shows ${name}` };
	}
	if (
		(reply.status === 500 || reply.status === 404) &&
		title === "Steam Workshop"
	) {
		return {
			state: "missing",
			said: `The Steam Workshop answered ${reply.status} with no item's page: there is no item with this id, or it is not visible to someone who is not signed in`,
		};
	}
	return undefined;
}

/**
 * Roblox's game page: a game anyone can open has the title `<name> | Play on Roblox` once the
 * link's redirect to its name is followed, and a place Roblox does not have ends in its
 * `request-error` page with a 404 (observed 2026-12-13).
 */
function decideRoblox(reply: Reply): Decided | undefined {
	if (reply.status === 404) {
		return {
			state: "missing",
			said: "Roblox answered 404: there is no game at this link",
		};
	}
	if (reply.status !== 200) return undefined;
	const name = /^(.+) \| Play on Roblox$/s.exec(
		decoded(titleOf(reply.body) ?? ""),
	)?.[1];
	return name === undefined
		? undefined
		: { state: "open", name, said: `Roblox shows the game ${name}` };
}

const encode = encodeURIComponent;

const page = (service: MoreService) => (target: { id: string }) => {
	switch (service) {
		case "chrome-web-store":
			return `https://chromewebstore.google.com/detail/${encode(target.id)}`;
		case "steam-workshop":
			return `https://steamcommunity.com/sharedfiles/filedetails/?id=${encode(target.id)}`;
		case "roblox":
			return `https://www.roblox.com/games/${encode(target.id)}`;
	}
};

const definition = (
	service: MoreService,
	maxBytes: number,
	decide: Definition["decide"],
): Definition => ({
	label: moreLabels[service],
	address: page(service),
	page: page(service),
	accept: pageAccept,
	maxBytes,
	// None of these answers may be read by a browser (src/catalogue/cors.ts), so a browser is not asked.
	browserReads: false,
	decide,
});

const services: Record<MoreService, Definition> = {
	// The page is up to a megabyte and its title is over half way through it.
	"chrome-web-store": definition(
		"chrome-web-store",
		3 * 1024 * 1024,
		decideChrome,
	),
	// The title is within the first few hundred bytes of both pages.
	"steam-workshop": definition("steam-workshop", 64 * 1024, decideSteam),
	roblox: definition("roblox", 64 * 1024, decideRoblox),
};

/** The address that answers for a target, and the page a person opens to look at the same thing. */
export const moreAddress = (target: MoreTarget): string =>
	services[target.service].address(target);
export const morePage = (target: MoreTarget): string =>
	services[target.service].page(target);

/**
 * Ask the Chrome Web Store, the Steam Workshop or Roblox about one link, as `getStanding` asks the
 * others. Only the command line asks: a browser may not read any of them.
 */
export const getMoreStanding = (
	transport: Transport,
	target: MoreTarget,
	options: StandingOptions = {},
): Promise<Fact<Standing>> =>
	askService(transport, target, services[target.service], options);
