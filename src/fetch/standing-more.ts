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
	type Reply,
	type StandingOptions,
} from "./standing.ts";
import { pageAccept, type Transport } from "./transport.ts";

const entities: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
};

/** The few character references a page's title and message use (`&amp;`, `&#39;`). */
function decoded(text: string): string {
	return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
		if (name.startsWith("#")) {
			const hex = name[1]?.toLowerCase() === "x";
			const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
			return Number.isInteger(code) && code > 0 && code < 0x110000
				? String.fromCodePoint(code)
				: whole;
		}
		return entities[name.toLowerCase()] ?? whole;
	});
}

/** The title of a page, with its character references decoded. */
const titleOf = (html: string): string =>
	decoded(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");

/** TestFlight's public page for a beta: open (it invites you to join), not taking testers, or not there. */
function decideTestFlight(reply: Reply): Decided | undefined {
	if (reply.status === 404) {
		return {
			state: "missing",
			said: "TestFlight answered 404: there is no beta at this link",
		};
	}
	if (reply.status !== 200) return undefined;
	// Observed 2026-12-13: a beta that takes no testers keeps the generic page title and says so in the page.
	if (/isn't accepting any new testers/i.test(decoded(reply.body))) {
		return {
			state: "closed",
			said: "This beta isn't accepting any new testers right now",
		};
	}
	const name = /^Join the (.+) beta - TestFlight - Apple$/s.exec(
		titleOf(reply.body),
	)?.[1];
	return name === undefined
		? undefined
		: {
				state: "open",
				name,
				said: `TestFlight invites you to join the ${name} beta`,
			};
}

/** Google Play's page for a package: a listed app has the store's title, a missing one is a 404. */
function decidePlayStore(reply: Reply): Decided | undefined {
	if (reply.status === 404) {
		return {
			state: "missing",
			said: "Google Play answered 404: there is no app with this package name (or none that this country may see)",
		};
	}
	if (reply.status !== 200) return undefined;
	const name = /^(.+) - Apps on Google Play$/s.exec(titleOf(reply.body))?.[1];
	return name === undefined
		? undefined
		: { state: "open", name, said: `Google Play lists ${name}` };
}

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
	const title = titleOf(reply.body);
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
	const title = titleOf(reply.body);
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
	const name = /^(.+) \| Play on Roblox$/s.exec(titleOf(reply.body))?.[1];
	return name === undefined
		? undefined
		: { state: "open", name, said: `Roblox shows the game ${name}` };
}

/** The address that answers for an id. */
const addresses: Record<MoreService, (id: string) => string> = {
	testflight: (id) => `https://testflight.apple.com/join/${id}`,
	"play-store": (id) =>
		`https://play.google.com/store/apps/details?id=${id}&hl=en`,
	"chrome-web-store": (id) => `https://chromewebstore.google.com/detail/${id}`,
	"steam-workshop": (id) =>
		`https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`,
	roblox: (id) => `https://www.roblox.com/games/${id}`,
};

/** The page a person opens to look at the same thing: the address, but in the person's own language for Google Play. */
const pages: Record<MoreService, (id: string) => string> = {
	...addresses,
	"play-store": (id) => `https://play.google.com/store/apps/details?id=${id}`,
};

const definition = (
	service: MoreService,
	maxBytes: number,
	decide: Definition["decide"],
): Definition => ({
	label: moreLabels[service],
	address: (target) => addresses[service](encodeURIComponent(target.id)),
	page: (target) => pages[service](encodeURIComponent(target.id)),
	accept: pageAccept,
	maxBytes,
	// None of these answers may be read by a browser (src/catalogue/cors.ts), so a browser is not asked.
	browserReads: false,
	decide,
});

const services: Record<MoreService, Definition> = {
	// A request that names no language got the page in English (observed 2026-12-13); the message
	// that says a beta is closed would be written in another language for one that asks for it.
	testflight: definition("testflight", 64 * 1024, decideTestFlight),
	// The page is over a megabyte and its title is near the end.
	"play-store": definition("play-store", 3 * 1024 * 1024, decidePlayStore),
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
 * Ask TestFlight, Google Play, the Chrome Web Store, the Steam Workshop or Roblox about one link,
 * as `getStanding` asks the others. Only the command line asks: a browser may not read any of them.
 */
export const getMoreStanding = (
	transport: Transport,
	target: MoreTarget,
	options: StandingOptions = {},
): Promise<Fact<Standing>> =>
	askService(transport, target, services[target.service], options);
