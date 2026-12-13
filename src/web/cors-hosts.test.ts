import { describe, expect, it } from "vitest";
import { corsObservations } from "../catalogue/cors.ts";
import { browserTransport } from "../fetch/browser.ts";

/** A page's `fetch` that a site refused to let it read: the browser only says it failed. */
const refused = (() => {
	throw new TypeError("Failed to fetch");
}) as unknown as typeof fetch;

/** The address of an entry with its `<names>` filled in. */
const filled = (address: string) => address.replace(/<[^>]+>/g, "name");

/**
 * The transport (layer 2) may not import the catalogue, so it keeps its own short list of the hosts
 * where everything measured was readable. This keeps that list and `catalogue/cors.ts` in step: a
 * failed request on such a host is the network's, on any other it is the browser's limit.
 */
describe("the hosts the browser transport knows answer every origin", () => {
	const hosts = [...new Set(corsObservations.map((entry) => entry.host))];

	it.each(hosts)("%s", async (host) => {
		const seen = corsObservations.filter((entry) => entry.host === host);
		const open = seen.every((entry) => entry.readable);
		const transport = browserTransport({
			fetch: refused,
			offline: () => false,
			pageProtocol: "https:",
		});
		for (const entry of seen) {
			const result = await transport.get(filled(entry.address));
			expect(result, entry.address).toMatchObject({
				readable: false,
				why: { reason: open ? "network" : "browser-cors" },
			});
		}
	});
});
