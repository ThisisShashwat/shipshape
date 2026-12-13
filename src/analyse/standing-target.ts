import type { StandingService, StandingTarget } from "../model/standing.ts";
import type { UrlClass } from "../model/url.ts";

/** The `service` slug `classifyUrl` gives a link, and the service shipshape asks about it. */
const serviceOf: Record<string, StandingService> = {
	testflight: "testflight",
	"app-store": "app-store",
	"play-store": "play-store",
	"discord-server-invite": "discord-invite",
};

/** The id of the thing a link of that service names, as the classifier names it. */
const idOf: Record<
	StandingService,
	"code" | "appId" | "packageId" | "inviteCode"
> = {
	testflight: "code",
	"app-store": "appId",
	"play-store": "packageId",
	"discord-invite": "inviteCode",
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
 * server link with the id that names the thing. A link to anything else, a Play testing link (it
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
	const country = service === "app-store" ? appStoreCountry(href) : undefined;
	return {
		service,
		link: href,
		id,
		...(country === undefined ? {} : { country }),
	};
}
