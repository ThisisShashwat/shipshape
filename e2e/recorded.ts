import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";

type Recorded = {
	status: number;
	headers: Record<string, string>;
	body?: string;
	bodyBase64?: string;
};

export type Log = {
	/** Every request the page made: its address and the Authorization header it carried. */
	requests: {
		url: string;
		method: string;
		authorization: string | undefined;
	}[];
	/** Requests to a host that is answered from the recordings (GitHub, the npm registry) for something nobody recorded. A flow expects none. */
	unrecorded: string[];
};

const root = join(process.cwd(), "fixtures");

/** What a real GitHub answer lets a page read: every origin, and the rate-limit headers. */
const cors = {
	"access-control-allow-origin": "*",
	"access-control-expose-headers":
		"ETag, Link, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-RateLimit-Resource, X-RateLimit-Used",
};

function readIndex(folder: string): Map<string, Recorded> {
	const index: Record<string, string> = JSON.parse(
		readFileSync(join(root, folder, "index.json"), "utf8"),
	);
	return new Map(
		Object.entries(index).map(([url, file]) => [
			url,
			JSON.parse(readFileSync(join(root, folder, file), "utf8")) as Recorded,
		]),
	);
}

/**
 * Make a page read the recorded answers of real repositories (the folders of `fixtures/`) when it
 * asks GitHub (or the npm registry, or itch.io's data for a game), and nothing else: every other site (except the app itself on localhost) fails as it
 * does offline, so no flow reaches the real network. Returns the log of what the page asked.
 */
export async function serveRecorded(
	page: Page,
	folders: readonly string[],
): Promise<Log> {
	const recorded = new Map<string, Recorded>();
	for (const folder of folders) {
		for (const [url, answer] of readIndex(folder)) {
			if (!recorded.has(url)) recorded.set(url, answer);
		}
	}
	const log: Log = { requests: [], unrecorded: [] };

	await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
	// itch.io's data for a game is the one address of itch.io that a browser may read (it sends a
	// wildcard origin); its game pages are left to the first route, which aborts them as a browser's
	// refusal to read them does.
	await page.route(
		/^https:\/\/(?:(?:api\.github\.com|raw\.githubusercontent\.com|registry\.npmjs\.org)\/|[a-z0-9-]+\.itch\.io\/[^/]+\/data\.json$)/,
		async (route) => {
			const request = route.request();
			if (request.method() === "OPTIONS") {
				return route.fulfill({
					status: 204,
					headers: {
						...cors,
						"access-control-allow-headers": "authorization, accept",
					},
				});
			}
			const answer = recorded.get(request.url());
			if (!answer) {
				log.unrecorded.push(request.url());
				return route.fulfill({
					status: 404,
					headers: cors,
					contentType: "application/json",
					body: JSON.stringify({ message: "Not Found" }),
				});
			}
			return route.fulfill({
				status: answer.status,
				headers: { ...answer.headers, ...cors },
				...(answer.bodyBase64 !== undefined
					? { body: Buffer.from(answer.bodyBase64, "base64") }
					: { body: answer.body ?? "" }),
			});
		},
	);
	// `www.npmjs.com` is left to the first route, which aborts it: a real browser cannot read that
	// site (it refuses even an opaque request), and Playwright's `fulfill` would add the CORS
	// headers itself, so a fulfilled answer could not show a site that blocks reading.
	page.on("request", (request) =>
		log.requests.push({
			url: request.url(),
			method: request.method(),
			authorization: request.headers().authorization,
		}),
	);
	return log;
}
