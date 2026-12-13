// Synthetic: every answer here is written in the test, in the shape of what TestFlight, Google Play,
// the Chrome Web Store, the Steam Workshop and Roblox answered on 2026-12-13. The recorded answers
// (all but Steam, which was refusing the recording, see fixtures/NOTICE.md) are tested in
// standing-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import type { MoreTarget } from "../model/standing.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { getMoreStanding, moreAddress, morePage } from "./standing-more.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");
const html = { "content-type": "text/html; charset=utf-8" };

const testflight: MoreTarget = {
	service: "testflight",
	link: "https://testflight.apple.com/join/AbCd1234",
	id: "AbCd1234",
};
const play: MoreTarget = {
	service: "play-store",
	link: "https://play.google.com/store/apps/details?id=com.example.app",
	id: "com.example.app",
};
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

const page = (title: string, message = "") =>
	`<!doctype html><html><head><title>${title}</title></head><body><p>${message}</p></body></html>`;

describe("the addresses asked for a link", () => {
	it.each([
		[
			testflight,
			"https://testflight.apple.com/join/AbCd1234",
			"https://testflight.apple.com/join/AbCd1234",
		],
		[
			play,
			"https://play.google.com/store/apps/details?id=com.example.app&hl=en",
			"https://play.google.com/store/apps/details?id=com.example.app",
		],
		[
			chrome,
			"https://chromewebstore.google.com/detail/abcdefghijklmnopabcdefghijklmnop",
		],
		[steam, "https://steamcommunity.com/sharedfiles/filedetails/?id=123456789"],
		[roblox, "https://www.roblox.com/games/1818"],
	])("%#", (target, address, shown = address) => {
		expect(moreAddress(target)).toBe(address);
		expect(morePage(target)).toBe(shown);
	});
});

describe("a TestFlight beta", () => {
	it("one that invites you to join is open, with its name", async () => {
		const fact = await ask(testflight, {
			body: page("Join the Thing &amp; Co beta - TestFlight - Apple"),
		});
		expect(fact).toEqual({
			ok: true,
			value: {
				service: "testflight",
				link: testflight.link,
				asked: "https://testflight.apple.com/join/AbCd1234",
				state: "open",
				name: "Thing & Co",
				said: "TestFlight invites you to join the Thing & Co beta",
			},
			source: {
				label: "TestFlight",
				url: "https://testflight.apple.com/join/AbCd1234",
				readAt: "2026-12-13T12:00:00.000Z",
			},
		});
	});

	it("one that takes no new testers is closed, whatever the page's title", async () => {
		const fact = await ask(testflight, {
			body: page(
				"TestFlight - Apple",
				"This beta isn&#39;t accepting any new testers right now.",
			),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "closed",
				said: "This beta isn't accepting any new testers right now",
			},
		});
		expect(fact.ok && "name" in fact.value).toBe(false);
	});

	it("a code TestFlight does not know is missing", async () => {
		const fact = await ask(testflight, {
			status: 404,
			headers: { "content-type": "text/html" },
			body: "<html><title></title><body>Not Found</body></html>",
		});
		expect(fact).toMatchObject({ ok: true, value: { state: "missing" } });
	});

	it("a page that is neither is not read, so a person is asked", async () => {
		const fact = await ask(testflight, {
			body: page("TestFlight - Apple", "Something new Apple wrote."),
		});
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network" },
		});
	});
});

describe("a Google Play app", () => {
	it("a listed app has the store's title and is open", async () => {
		const fact = await ask(play, {
			body: page("Thing: Match &amp; Merge - Apps on Google Play"),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "Thing: Match & Merge",
				said: "Google Play lists Thing: Match & Merge",
			},
		});
	});

	it("a package Google Play answers 404 for is missing, and the finding says a country may hide an app", async () => {
		const fact = await ask(play, {
			status: 404,

			body: page("Not Found"),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				said: "Google Play answered 404: there is no app with this package name (or none that this country may see)",
			},
		});
	});

	it("a page with no store title (a consent page, a sign-in) is not read", async () => {
		const fact = await ask(play, {
			body: page("Before you continue to Google"),
		});
		expect(fact).toMatchObject({ ok: false, why: { reason: "network" } });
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
	it.each([testflight, play, chrome, steam, roblox])(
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
