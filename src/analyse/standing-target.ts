import type { StandingService, StandingTarget } from "../model/standing.ts";
import type { UrlClass } from "../model/url.ts";
import { classifyUrl } from "./classify.ts";
import { isChromeExtensionId } from "./package-links.ts";

/** The `service` slug `classifyUrl` gives a link, and the service shipshape asks about it. */
const serviceOf: Record<string, StandingService> = {
	testflight: "testflight",
	"app-store": "app-store",
	"play-store": "play-store",
	"discord-server-invite": "discord-invite",
	"chrome-web-store": "chrome-web-store",
	"steam-workshop": "steam-workshop",
	roblox: "roblox",
};

/** The id of the thing a link of that service names, as the classifier names it. */
const idOf: Record<
	StandingService,
	| "code"
	| "appId"
	| "packageId"
	| "inviteCode"
	| "extensionId"
	| "workshopId"
	| "placeId"
> = {
	testflight: "code",
	"app-store": "appId",
	"play-store": "packageId",
	"discord-invite": "inviteCode",
	"chrome-web-store": "extensionId",
	"steam-workshop": "workshopId",
	roblox: "placeId",
};

/** `https://apps.apple.com/de/app/...`: the two letters that come first in the path, when they are a country. */
function appStoreCountry(link: string): string | undefined {
	try {
		return /^\/([a-z]{2})\//.exec(new URL(link).pathname)?.[1];
	} catch {
		return undefined;
	}
}

/**
 * What a link asks a service to look up, when it is a TestFlight, App Store, Play Store or Discord
 * server link, a Chrome Web Store listing, a Steam Workshop item or a Roblox game with the id that names the thing. A link to anything else, a Play testing link (it
 * sends everyone to a sign-in page) or a Discord install link names nothing to look up.
 */
export function standingTarget(
	link: UrlClass,
	href: string,
): StandingTarget | undefined {
	const service =
		link.service === undefined ? undefined : serviceOf[link.service];
	if (service === undefined) return undefined;
	const id = link.ids[idOf[service]];
	if (id === undefined || id === "") return undefined;
	// An id of the wrong shape opens no listing: the rule that judges the link says so.
	if (service === "chrome-web-store" && !isChromeExtensionId(id))
		return undefined;
	const country = service === "app-store" ? appStoreCountry(href) : undefined;
	return {
		service,
		link: href,
		id,
		...(country === undefined ? {} : { country }),
	};
}

/**
 * The Discord server invites among some addresses (a README's links, the words of a description),
 * each counted once and no more than `most` of them: a bot's test server is one invite, and a
 * README that lists dozens is not asked about all.
 */
export function discordInvites(
	addresses: readonly string[],
	most = 3,
): StandingTarget[] {
	const seen = new Set<string>();
	const found: StandingTarget[] = [];
	for (const address of addresses) {
		const target = standingTarget(classifyUrl(address), address);
		const key = address.trim().replace(/\/+$/, "");
		if (target?.service !== "discord-invite" || seen.has(key)) continue;
		seen.add(key);
		found.push(target);
		if (found.length === most) break;
	}
	return found;
}
