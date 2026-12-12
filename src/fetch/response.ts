import type { HeaderMap } from "./transport.ts";

/** The headers of a response as a map with lower-case names. */
export function headerMap(headers: Headers): HeaderMap {
	const map: HeaderMap = {};
	headers.forEach((value, name) => {
		map[name.toLowerCase()] = value;
	});
	return map;
}

/** Read at most `maxBytes` of a body, then stop and say so. */
export async function readBody(
	response: Response,
	maxBytes: number,
): Promise<{ bytes: Uint8Array; truncated: boolean }> {
	const reader = response.body?.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	let truncated = false;
	while (reader) {
		const { done, value } = await reader.read();
		if (done) break;
		const room = maxBytes - total;
		chunks.push(value.length > room ? value.subarray(0, room) : value);
		total += Math.min(value.length, room);
		if (value.length > room) {
			truncated = true;
			await reader.cancel();
			break;
		}
	}
	return { bytes: concat(chunks, total), truncated };
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.length;
	}
	return bytes;
}

/** Whether an address is GitHub's API: the only host a token is ever sent to. */
export function isGithubApi(url: string): boolean {
	const parsed = new URL(url);
	return (
		parsed.protocol === "https:" &&
		parsed.hostname === "api.github.com" &&
		parsed.port === ""
	);
}
