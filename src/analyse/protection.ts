import {
	protectionHeaders,
	protectionTitles,
} from "../catalogue/protection.ts";
import type { HeaderMap } from "../model/playable.ts";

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
