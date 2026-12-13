import type { StandingService, StandingTarget } from "../model/standing.ts";
import type { UrlClass } from "../model/url.ts";
import { classifyUrl } from "./classify.ts";

/**
 * What `classifyUrl` calls a service (its `service` slug), the service shipshape asks about it, and
 * the name the classifier gives the id that names the thing.
 */
const kinds: Record<
	string,
	[
		StandingService,
		(
			| "code"
			| "appId"
			| "packageId"
			| "inviteCode"
			| "extensionId"
			| "workshopId"
			| "placeId"
		),
	]
> = {
	testflight: ["testflight", "code"],
	"app-store": ["app-store", "appId"],
	"play-store": ["play-store", "packageId"],
	"discord-server-invite": ["discord-invite", "inviteCode"],
	"chrome-web-store": ["chrome-web-store", "extensionId"],
	"steam-workshop": ["steam-workshop", "workshopId"],
	roblox: ["roblox", "placeId"],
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
	const kind = link.service === undefined ? undefined : kinds[link.service];
	if (kind === undefined) return undefined;
	const [service, name] = kind;
	const id = link.ids[name];
	if (id === undefined || id === "") return undefined;
	// A Chrome extension id is 32 letters from a to p; one of another shape opens no listing, and the rule that judges the link says so.
	if (service === "chrome-web-store" && !/^[a-p]{32}$/.test(id)) {
		return undefined;
	}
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
