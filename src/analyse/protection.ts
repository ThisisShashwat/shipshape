import {
	protectionHeaders,
	protectionTitles,
} from "../catalogue/protection.ts";
import type { Fact } from "../model/fact.ts";
import type { HeaderMap, PageFacts } from "../model/playable.ts";

/** What a header says, in words for a report: `Cloudflare (cf-mitigated: challenge)`. */
export function protectionInHeaders(headers: HeaderMap): string[] {
	return protectionHeaders.flatMap((entry) => {
		const value = headers[entry.header]?.trim().toLowerCase();
		return value !== undefined && entry.values.includes(value)
			? [`${entry.service} (${entry.header}: ${value})`]
			: [];
	});
}

/** What a page title says: `Cloudflare (the page is titled "Just a moment...")`. */
export function protectionInTitle(title: string | undefined): string[] {
	const text = title?.trim();
	if (text === undefined || text === "") return [];
	return protectionTitles
		.filter((entry) => entry.title.test(text))
		.map((entry) => `${entry.service} (the page is titled "${text}")`);
}

/** Every sign of a protection page in the headers and the title of one answer, without repeats. */
export function protectionSigns(
	headers: HeaderMap,
	title: string | undefined,
): string[] {
	return [
		...new Set([...protectionInHeaders(headers), ...protectionInTitle(title)]),
	];
}

/** How the signs of a protection page are joined into the reason an error page was not read. */
const joint = "; ";

export const joinSigns = (signs: readonly string[]): string =>
	signs.join(joint);

/**
 * The signs of a protection page in the page fact: those of a page that was read, or those kept in
 * the reason an error page was not read (an error page is not the app's page, but a challenge
 * still has to be told from a dead link).
 */
export function protectionOfPage(page: Fact<PageFacts> | undefined): string[] {
	if (page === undefined) return [];
	if (page.ok) return page.value.protection;
	return page.why.reason === "bot-protection"
		? page.why.detail.split(joint)
		: [];
}
