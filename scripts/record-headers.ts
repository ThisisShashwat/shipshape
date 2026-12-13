import type { HeaderMap } from "../src/fetch/transport.ts";

/** The response headers a recording keeps: the type, paging, the tag and the rate limit. */
export function keepHeaders(headers: HeaderMap): HeaderMap {
	const kept: HeaderMap = {};
	for (const [name, value] of Object.entries(headers)) {
		if (
			["content-type", "link", "etag"].includes(name) ||
			name.startsWith("x-ratelimit-")
		) {
			kept[name] = value;
		}
	}
	return kept;
}
