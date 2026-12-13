// Synthetic: every answer here is written in the test, in the shape of what the Chrome Web Store,
// the Steam Workshop and Roblox answered on 2026-12-13. The recorded answers (Chrome Web Store and
// Roblox; Steam was refusing the recording, see fixtures/NOTICE.md) are tested in
// standing-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import type { MoreTarget } from "../model/standing.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { getMoreStanding, moreAddress, morePage } from "./standing-more.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");
const html = { "content-type": "text/html; charset=utf-8" };

const chrome: MoreTarget = {
	service: "chrome-web-store",
	link: "https://chromewebstore.google.com/detail/thing/abcdefghijklmnopabcdefghijklmnop",
	id: "abcdefghijklmnopabcdefghijklmnop",
};
const steam: MoreTarget = {
	service: "steam-workshop",
	link: "https://steamcommunity.com/sharedfiles/filedetails/?id=123456789",
	id: "123456789",
};
const roblox: MoreTarget = {
	service: "roblox",
	link: "https://www.roblox.com/games/1818/Classic-Crossroads",
	id: "1818",
};

function ask(target: MoreTarget, reply: Partial<Recorded>) {
	const transport = FixtureTransport.fromRecordings([
		{ url: moreAddress(target), status: 200, headers: html, ...reply },
	]);
	return getMoreStanding(transport, target, { now });
}

const page = (title: string) =>
	`<!doctype html><html><head><title>${title}</title></head><body></body></html>`;

describe("the addresses asked for a link", () => {
	it.each([
		[
			chrome,
			"https://chromewebstore.google.com/detail/abcdefghijklmnopabcdefghijklmnop",
		],
		[steam, "https://steamcommunity.com/sharedfiles/filedetails/?id=123456789"],
		[roblox, "https://www.roblox.com/games/1818"],
	])("%#", (target, address) => {
		expect(moreAddress(target)).toBe(address);
		expect(morePage(target)).toBe(address);
	});
});

describe("a Chrome Web Store listing", () => {
	it("a page with the store's title and the extension's name is open", async () => {
		expect(
			await ask(chrome, { body: page("Thing &amp; Co - Chrome Web Store") }),
		).toEqual({
			ok: true,
			value: {
				service: "chrome-web-store",
				link: chrome.link,
				asked: moreAddress(chrome),
				state: "open",
				name: "Thing & Co",
				said: "The Chrome Web Store lists Thing & Co",
			},
			source: {
				label: "the Chrome Web Store",
				url: moreAddress(chrome),
				readAt: "2026-12-13T12:00:00.000Z",
			},
		});
	});

	it("the bare title the store gives an id it does not have is missing, and a 404 is too", async () => {
		expect(await ask(chrome, { body: page("Chrome Web Store") })).toMatchObject(
			{
				ok: true,
				value: {
					state: "missing",
					said: expect.stringContaining("no listing for this id"),
				},
			},
		);
		expect(
			await ask(chrome, { status: 404, body: page("Not found") }),
		).toMatchObject({ ok: true, value: { state: "missing" } });
	});

	it("a page of another shape is not read", async () => {
		expect(
			await ask(chrome, { body: page("Before you continue to Google") }),
		).toMatchObject({ ok: false, why: { reason: "network" } });
	});
});

describe("a Steam Workshop item", () => {
	it("a page titled for the Workshop with the item's name is open", async () => {
		expect(
			await ask(steam, { body: page("Steam Workshop::[VJ] Cry of Fear") }),
		).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "[VJ] Cry of Fear",
				said: "The Steam Workshop shows [VJ] Cry of Fear",
			},
		});
	});

	it("a 500 with the bare Workshop title is an id with no item", async () => {
		expect(
			await ask(steam, { status: 500, body: page("Steam Workshop") }),
		).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				said: expect.stringContaining("answered 500"),
			},
		});
	});

	it("Steam's refusal for asking too fast is a limit, with the service named", async () => {
		expect(
			await ask(steam, {
				status: 429,
				body: page("Steam Community :: Error"),
			}),
		).toMatchObject({
			ok: false,
			why: { reason: "rate-limited", service: "the Steam Workshop" },
		});
	});

	it.each([
		["an error page with a 200", 200, "Steam Community :: Error"],
		["a 500 with another title", 500, "Steam Community :: Error"],
	])("%s is not read", async (_what, status, title) => {
		expect(await ask(steam, { status, body: page(title) })).toMatchObject({
			ok: false,
		});
	});
});

describe("a Roblox game", () => {
	it("a page titled with the game's name is open", async () => {
		expect(
			await ask(roblox, { body: page("Don&#x27;t Steal! | Play on Roblox") }),
		).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "Don't Steal!",
				said: "Roblox shows the game Don't Steal!",
			},
		});
	});

	it("a place that ends in Roblox's error page with a 404 is missing", async () => {
		expect(
			await ask(roblox, { status: 404, body: page("Roblox") }),
		).toMatchObject({
			ok: true,
			value: { state: "missing", said: expect.stringContaining("404") },
		});
	});

	it("a page of another shape is not read", async () => {
		expect(await ask(roblox, { body: page("Roblox") })).toMatchObject({
			ok: false,
			why: { reason: "network" },
		});
	});
});

describe("a browser", () => {
	it.each([chrome, steam, roblox])(
		"is not asked for $service, whose answer it may not read",
		async (target) => {
			const transport = FixtureTransport.fromRecordings([], "browser");
			expect(await getMoreStanding(transport, target, { now })).toMatchObject({
				ok: false,
				why: { reason: "browser-cors" },
				source: { url: morePage(target) },
			});
			expect(transport.requested).toEqual([]);
		},
	);
});
