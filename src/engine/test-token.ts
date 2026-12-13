import type { Transport } from "../fetch/transport.ts";

/**
 * The same recordings, answered as GitHub answers a person with a token: a limit of 5,000 requests
 * an hour. The recorded answers are of an anonymous visitor's (60 an hour), which is what makes the
 * engine open the newest commits only as far as it needs; this is for a test of the other case.
 */
export function withToken<T extends Transport>(transport: T): T {
	const get = transport.get.bind(transport);
	transport.get = async (url, options) => {
		const result = await get(url, options);
		if (!result.readable || !("x-ratelimit-limit" in result.headers)) {
			return result;
		}
		return {
			...result,
			headers: {
				...result.headers,
				"x-ratelimit-limit": "5000",
				"x-ratelimit-remaining": "4999",
			},
		};
	};
	return transport;
}
