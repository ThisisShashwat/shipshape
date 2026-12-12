import type { PublishingService } from "../catalogue/registry-services.ts";
import { classifyUrl } from "./classify.ts";

/** A link found in some text, and the service it belongs to. */
export type ServiceLink = { service: string; label: string; url: string };

/**
 * The links among some addresses that belong to one of the services, each counted once (the same
 * address twice, or with a trailing slash, is one link). Used to find a store listing or a server
 * invite in a README, the description or a page.
 */
export function linksOnServices(
	urls: readonly string[],
	services: readonly PublishingService[],
): ServiceLink[] {
	const seen = new Set<string>();
	return urls.flatMap((url) => {
		const found = classifyUrl(url);
		const service = services.find((entry) => entry.service === found.service);
		const key = url.trim().replace(/\/+$/, "");
		if (service === undefined || found.kind === "unknown" || seen.has(key)) {
			return [];
		}
		seen.add(key);
		return [{ service: service.service, label: service.label, url }];
	});
}
