import type { HeaderMap } from "../src/fetch/transport.ts";

/** Headers the clients read besides the type, the tag and a link: a host's paging and its rate limit. */
const kept = new Set([
	"content-type",
	"link",
	"etag",
	"x-next-page",
	"x-prev-page",
	"x-page",
	"x-per-page",
	"x-total",
	"x-total-pages",
	"x-total-count",
	"ratelimit",
	"ratelimit-policy",
]);

/** The response headers a recording keeps: the type, paging, the tag and the rate limit (GitHub's `x-ratelimit-*`, GitLab's `ratelimit-*`). */
export function keepHeaders(headers: HeaderMap): HeaderMap {
	const result: HeaderMap = {};
	for (const [name, value] of Object.entries(headers)) {
		if (
			kept.has(name) ||
			name.startsWith("x-ratelimit-") ||
			name.startsWith("ratelimit-")
		) {
			result[name] = value;
		}
	}
	return result;
}
