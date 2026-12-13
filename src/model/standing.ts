import type { Fact } from "./fact.ts";

/** The links whose standing shipshape asks a service about: a store listing, a beta programme, a Discord server. */
export const standingServices = [
	"testflight",
	"app-store",
	"play-store",
	"discord-invite",
	"chrome-web-store",
	"steam-workshop",
	"roblox",
] as const;

export type StandingService = (typeof standingServices)[number];

/**
 * The services none of whose answers a browser may read (`src/catalogue/cors.ts`), with what a
 * person calls each: only the command line asks them, and their readers are a file of their own that
 * a browser never fetches.
 */
export const moreLabels = {
	testflight: "TestFlight",
	"play-store": "Google Play",
	"chrome-web-store": "the Chrome Web Store",
	"steam-workshop": "the Steam Workshop",
	roblox: "Roblox",
} as const;

export type MoreService = keyof typeof moreLabels;

/** The services whose readers are in the file the command line fetches (`fetch/standing.ts`). */
export type CoreService = Exclude<StandingService, MoreService>;

/** What to ask the service: the thing a link names, found in its address. */
export type StandingTarget = {
	service: StandingService;
	/** The link, as written. */
	link: string;
	/** A TestFlight code, an App Store id, a Play package name or a Discord invite code. */
	id: string;
	/** An App Store link's country (`us`, `de`), when its address has one. */
	country?: string;
};

/**
 * What the service said about one link: whether the thing the link names is there for anyone.
 * "Not there" and "not open" are answers, not failures to read; a service that could not be read is
 * an unavailable fact with its reason.
 */
export type Standing = {
	service: StandingService;
	link: string;
	/** The page or public endpoint that was asked. */
	asked: string;
	/** `open`: listed, or taking testers, or a live invite. `closed`: it exists and is not open (a beta with no room, an invite that ran out). `missing`: the service does not know it. */
	state: "open" | "closed" | "missing";
	/** What the service calls it: the app, the beta or the server. */
	name?: string;
	/** What the service said that decides it, in its words or as a phrase for its status. */
	said: string;
	/** For an App Store link with no country: the store that was asked instead, since the app may be listed in another. */
	assumed?: string;
	/** For a Discord invite that stops working on a date: that date. */
	expires?: string;
};

/** One link and what asking its service gave. */
export type StandingRead = { link: string; fact: Fact<Standing> };

/** A target of one of the services in `fetch/standing.ts`. */
export type CoreTarget = StandingTarget & { service: CoreService };

/** A target of one of the services only the command line asks (`fetch/standing-more.ts`). */
export type MoreTarget = StandingTarget & { service: MoreService };

export const isMoreTarget = (target: StandingTarget): target is MoreTarget =>
	target.service in moreLabels;
