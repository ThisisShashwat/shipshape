import type { Fact, Source, Why } from "../model/fact.ts";
import type {
	CoreService,
	CoreTarget,
	Standing,
	StandingTarget,
} from "../model/standing.ts";
import {
	type GetResult,
	pageAccept,
	type Transport,
	whyFromStatus,
} from "./transport.ts";

export type StandingOptions = {
	/** The clock, for `readAt` and a `Retry-After` reset time (tests fix it). */
	now?: () => Date;
};

/** What a service's answer decided, before the target's own bookkeeping is added. */
export type Decided = Pick<Standing, "state" | "name" | "said" | "expires">;

export type Reply = Extract<GetResult, { readable: true }>;

export type Definition = {
	/** What a person calls the service, for a fact's source and a rate-limit reason. */
	label: string;
	/** The page or public endpoint that answers for one target. */
	address(target: StandingTarget): string;
	/** The page a person opens to look at the thing themselves. */
	page(target: StandingTarget): string;
	accept: string;
	/** The body is cut at this many bytes. */
	maxBytes: number;
	/** A page of the web app may read the answer (measured in Chromium, `src/catalogue/cors.ts`): when it may not, a browser is not asked, since the request would fetch the whole page and throw it away. */
	browserReads: boolean;
	/** The standing the answer shows, or nothing when it is an answer the reader does not know. */
	decide(reply: Reply, target: StandingTarget): Decided | undefined;
};

const encode = encodeURIComponent;

const notWhatAsked = (label: string): Why => ({
	reason: "network",
	detail: `${label} answered with a page or data of a kind shipshape does not read`,
});

const entities: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
};

/** The few character references a page's title and message use (`&amp;`, `&#39;`). */
export function decoded(text: string): string {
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

export const titleOf = (html: string): string | undefined =>
	/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];

function jsonOf(body: string): unknown {
	try {
		return JSON.parse(body);
	} catch {
		return undefined;
	}
}

const objectOf = (value: unknown): Record<string, unknown> | undefined =>
	typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;

const stringOf = (value: unknown): string | undefined =>
	typeof value === "string" && value !== "" ? value : undefined;

/** TestFlight's public page for a beta: open (it invites you to join), not taking testers, or not there. */
function decideTestFlight(reply: Reply): Decided | undefined {
	if (reply.status === 404) {
		return {
			state: "missing",
			said: "TestFlight answered 404: there is no beta at this link",
		};
	}
	if (reply.status !== 200) return undefined;
	const title = decoded(titleOf(reply.body) ?? "");
	// Observed 2026-12-13: a beta that takes no testers keeps the generic page title and says so in the page.
	const closed = /isn't accepting any new testers/i.exec(decoded(reply.body));
	if (closed !== null) {
		return {
			state: "closed",
			said: "This beta isn't accepting any new testers right now",
		};
	}
	const name = /^Join the (.+) beta - TestFlight - Apple$/s.exec(title)?.[1];
	return name === undefined
		? undefined
		: {
				state: "open",
				name,
				said: `TestFlight invites you to join the ${name} beta`,
			};
}

/** Apple's documented lookup: `resultCount` is 0 for an id the store does not list. */
function decideAppStore(
	reply: Reply,
	target: StandingTarget,
): Decided | undefined {
	if (reply.status !== 200) return undefined;
	const json = objectOf(jsonOf(reply.body));
	if (json === undefined || !Array.isArray(json.results)) return undefined;
	const store = (target.country ?? "us").toUpperCase();
	if (json.resultCount === 0 && json.results.length === 0) {
		return {
			state: "missing",
			said: `Apple's lookup finds no app with this id in the ${store} App Store`,
		};
	}
	const app = objectOf(json.results[0]);
	const name = stringOf(app?.trackName);
	if (name === undefined) return undefined;
	const mac = app?.kind === "mac-software";
	return {
		state: "open",
		name,
		said: `The ${store} App Store lists ${name}${mac ? " (a Mac app)" : ""}`,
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
	const name = /^(.+) - Apps on Google Play$/s.exec(
		decoded(titleOf(reply.body) ?? ""),
	)?.[1];
	return name === undefined
		? undefined
		: { state: "open", name, said: `Google Play lists ${name}` };
}

/** Discord's documented invite endpoint: a guild's name, or the code of the error for an invite that is gone. */
function decideDiscord(reply: Reply): Decided | undefined {
	const json = objectOf(jsonOf(reply.body));
	if (json === undefined) return undefined;
	if (reply.status === 200) {
		const name = stringOf(objectOf(json.guild)?.name);
		const expires = stringOf(json.expires_at);
		return {
			state: "open",
			said: `Discord shows the invite${name === undefined ? "" : ` to ${name}`}`,
			...(name === undefined ? {} : { name }),
			...(expires === undefined ? {} : { expires }),
		};
	}
	if (reply.status !== 404) return undefined;
	// Error codes of Discord's API: 10006 is "Unknown Invite", 50270 is "Invite is expired".
	if (json.code === 10006) {
		return { state: "missing", said: "Discord says: Unknown Invite" };
	}
	if (json.code === 50270) {
		return { state: "closed", said: "Discord says: Invite is expired" };
	}
	return undefined;
}

const services: Record<CoreService, Definition> = {
	testflight: {
		label: "TestFlight",
		address: (target) =>
			`https://testflight.apple.com/join/${encode(target.id)}`,
		page: (target) => `https://testflight.apple.com/join/${encode(target.id)}`,
		// A request that names no language got the page in English (observed 2026-12-13); the message
		// that says a beta is closed would be written in another language for one that asks for it.
		accept: pageAccept,
		maxBytes: 64 * 1024,
		browserReads: false,
		decide: decideTestFlight,
	},
	"app-store": {
		label: "the App Store",
		address: (target) =>
			`https://itunes.apple.com/lookup?id=${encode(target.id)}&country=${encode(target.country ?? "us")}`,
		page: (target) =>
			`https://apps.apple.com/${target.country ?? "us"}/app/id${encode(target.id)}`,
		accept: "application/json",
		maxBytes: 256 * 1024,
		browserReads: true,
		decide: decideAppStore,
	},
	"play-store": {
		label: "Google Play",
		address: (target) =>
			`https://play.google.com/store/apps/details?id=${encode(target.id)}&hl=en`,
		page: (target) =>
			`https://play.google.com/store/apps/details?id=${encode(target.id)}`,
		accept: pageAccept,
		// The page is over a megabyte and its title is near the end.
		maxBytes: 3 * 1024 * 1024,
		browserReads: false,
		decide: decidePlayStore,
	},
	"discord-invite": {
		label: "Discord",
		address: (target) =>
			`https://discord.com/api/v10/invites/${encode(target.id)}?with_expiration=true`,
		page: (target) => `https://discord.com/invite/${encode(target.id)}`,
		accept: "application/json",
		maxBytes: 64 * 1024,
		browserReads: true,
		decide: decideDiscord,
	},
};

/** The address that answers for a target, and the page a person opens to look at the same thing. */
export const standingAddress = (target: CoreTarget): string =>
	services[target.service].address(target);
export const standingPage = (target: CoreTarget): string =>
	services[target.service].page(target);

/** The note on an App Store answer for a link that names no country. */
const assumedStore = "the US App Store (the link names no country)";

/**
 * Ask a store, a beta programme or Discord about one link. "Not there" and "not open" are answers,
 * so they are facts with a state; a limit, a refusal, a timeout, a browser that may not read the
 * site, or an answer the reader does not recognise is an unavailable fact with its reason, and the
 * rule that wanted it asks a person instead. One request, never retried.
 */
export const getStanding = (
	transport: Transport,
	target: CoreTarget,
	options: StandingOptions = {},
): Promise<Fact<Standing>> =>
	askService(transport, target, services[target.service], options);

/** The request and the reading of its answer that every service shares, for the service's own definition. */
export async function askService(
	transport: Transport,
	target: StandingTarget,
	definition: Definition,
	options: StandingOptions = {},
): Promise<Fact<Standing>> {
	const now = options.now ?? (() => new Date());
	const asked = definition.address(target);
	const source = (): Source => ({
		label: definition.label,
		url: definition.page(target),
		readAt: now().toISOString(),
	});
	const failure = (why: Why): Fact<Standing> => ({
		ok: false,
		why,
		source: source(),
	});
	if (transport.kind === "browser" && !definition.browserReads) {
		return failure({ reason: "browser-cors" });
	}
	const reply = await transport.get(asked, {
		headers: { accept: definition.accept },
		maxBytes: definition.maxBytes,
	});
	if (!reply.readable) return failure(reply.why);
	const decided = definition.decide(reply, target);
	if (decided === undefined) {
		const why = whyFromStatus(reply.status, reply.headers, now().getTime());
		if (why !== undefined && why.reason !== "not-found") {
			return failure(
				why.reason === "rate-limited"
					? { ...why, service: definition.label }
					: why,
			);
		}
		return failure(
			reply.status === 200 || reply.status === 404
				? notWhatAsked(definition.label)
				: {
						reason: "network",
						detail: `${definition.label} answered ${reply.status}`,
					},
		);
	}
	const assumed =
		target.service === "app-store" &&
		target.country === undefined &&
		decided.state === "missing"
			? assumedStore
			: undefined;
	return {
		ok: true,
		value: {
			service: target.service,
			link: target.link,
			asked,
			...decided,
			...(assumed === undefined ? {} : { assumed }),
		},
		source: source(),
	};
}
