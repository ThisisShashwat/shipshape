// Synthetic: every answer here is written in the test, in the shape of what TestFlight, Apple's
// lookup, Google Play and Discord answered on 2026-12-13. The recorded answers are tested in
// standing-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import type { StandingTarget } from "../model/standing.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { getStanding, standingAddress, standingPage } from "./standing.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");
const json = { "content-type": "application/json" };
const html = { "content-type": "text/html;charset=utf-8" };

const testflight: StandingTarget = {
	service: "testflight",
	link: "https://testflight.apple.com/join/AbCd1234",
	id: "AbCd1234",
};
const appStore: StandingTarget = {
	service: "app-store",
	link: "https://apps.apple.com/de/app/thing/id1234567890",
	id: "1234567890",
	country: "de",
};
const appStoreNoCountry: StandingTarget = {
	service: "app-store",
	link: "https://apps.apple.com/app/id1234567890",
	id: "1234567890",
};
const play: StandingTarget = {
	service: "play-store",
	link: "https://play.google.com/store/apps/details?id=com.example.app",
	id: "com.example.app",
};
const discord: StandingTarget = {
	service: "discord-invite",
	link: "https://discord.gg/AbCdEf",
	id: "AbCdEf",
};

function ask(target: StandingTarget, reply: Partial<Recorded>) {
	const transport = FixtureTransport.fromRecordings([
		{
			url: standingAddress(target),
			status: 200,
			headers: json,
			...reply,
		},
	]);
	return getStanding(transport, target, { now });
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
			appStore,
			"https://itunes.apple.com/lookup?id=1234567890&country=de",
			"https://apps.apple.com/de/app/id1234567890",
		],
		[
			appStoreNoCountry,
			"https://itunes.apple.com/lookup?id=1234567890&country=us",
			"https://apps.apple.com/us/app/id1234567890",
		],
		[
			play,
			"https://play.google.com/store/apps/details?id=com.example.app&hl=en",
			"https://play.google.com/store/apps/details?id=com.example.app",
		],
		[
			discord,
			"https://discord.com/api/v10/invites/AbCdEf?with_expiration=true",
			"https://discord.com/invite/AbCdEf",
		],
	])("%#", (target, asked, page) => {
		expect(standingAddress(target)).toBe(asked);
		expect(standingPage(target)).toBe(page);
	});

	it("an id is encoded as a path segment", () => {
		expect(standingAddress({ ...discord, id: "a b/c" })).toContain(
			"/invites/a%20b%2Fc?",
		);
	});
});

describe("a TestFlight beta", () => {
	it("one that invites you to join is open, with its name", async () => {
		const fact = await ask(testflight, {
			headers: html,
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
			headers: html,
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
			headers: html,
			body: page("TestFlight - Apple", "Something new Apple wrote."),
		});
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network" },
		});
	});
});

describe("an App Store app", () => {
	const lookup = (results: unknown[]) =>
		JSON.stringify({ resultCount: results.length, results });

	it("an app Apple's lookup lists is open, with its name", async () => {
		const fact = await ask(appStore, {
			body: lookup([{ trackName: "Thing", kind: "software" }]),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "Thing",
				said: "The DE App Store lists Thing",
			},
		});
	});

	it("a Mac app says so", async () => {
		const fact = await ask(appStore, {
			body: lookup([{ trackName: "Thing", kind: "mac-software" }]),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: { said: "The DE App Store lists Thing (a Mac app)" },
		});
	});

	it("an id the store does not list is missing in the store the link names", async () => {
		const fact = await ask(appStore, { body: lookup([]) });
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				said: "Apple's lookup finds no app with this id in the DE App Store",
			},
		});
		expect(fact.ok && "assumed" in fact.value).toBe(false);
	});

	it("an id missing from the store asked for a link with no country says which store that was", async () => {
		const fact = await ask(appStoreNoCountry, { body: lookup([]) });
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				said: "Apple's lookup finds no app with this id in the US App Store",
				assumed: "the US App Store (the link names no country)",
			},
		});
	});

	it.each([
		["not JSON", "<html>oops</html>"],
		["JSON of another shape", '{"errorMessage":"nope"}'],
		["a result with no name", lookup([{ kind: "software" }])],
	])("%s is not read", async (_what, body) => {
		expect(await ask(appStore, { body })).toMatchObject({
			ok: false,
			why: { reason: "network" },
		});
	});
});

describe("a Google Play app", () => {
	it("a listed app has the store's title and is open", async () => {
		const fact = await ask(play, {
			headers: html,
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
			headers: html,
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
			headers: html,
			body: page("Before you continue to Google"),
		});
		expect(fact).toMatchObject({ ok: false, why: { reason: "network" } });
	});
});

describe("a Discord invite", () => {
	it("a live invite is open, with the server's name and no date when it never expires", async () => {
		const fact = await ask(discord, {
			body: JSON.stringify({
				type: 0,
				code: "AbCdEf",
				expires_at: null,
				guild: { id: "1", name: "Thing Club" },
			}),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "Thing Club",
				said: "Discord shows the invite to Thing Club",
			},
		});
		expect(fact.ok && "expires" in fact.value).toBe(false);
	});

	it("an invite that ends on a date says when", async () => {
		const fact = await ask(discord, {
			body: JSON.stringify({
				code: "AbCdEf",
				expires_at: "2027-01-09T18:55:58+00:00",
				guild: { name: "Thing Club" },
			}),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: { state: "open", expires: "2027-01-09T18:55:58+00:00" },
		});
	});

	it("a live invite that names no server is still open", async () => {
		const fact = await ask(discord, { body: JSON.stringify({ code: "x" }) });
		expect(fact).toMatchObject({
			ok: true,
			value: { state: "open", said: "Discord shows the invite" },
		});
	});

	it("an expired invite is closed, and an unknown one is missing", async () => {
		const expired = await ask(discord, {
			status: 404,
			body: '{"message": "Invite is expired.", "code": 50270}',
		});
		expect(expired).toMatchObject({
			ok: true,
			value: { state: "closed", said: "Discord says: Invite is expired" },
		});
		const unknown = await ask(discord, {
			status: 404,
			body: '{"message": "Unknown Invite", "code": 10006}',
		});
		expect(unknown).toMatchObject({
			ok: true,
			value: { state: "missing", said: "Discord says: Unknown Invite" },
		});
	});

	it("a 404 with another code is not read", async () => {
		const fact = await ask(discord, {
			status: 404,
			body: '{"message": "Something else", "code": 99999}',
		});
		expect(fact).toMatchObject({ ok: false, why: { reason: "network" } });
	});
});

describe("answers that are not an answer", () => {
	it("a limit names the service and when it clears", async () => {
		const fact = await ask(discord, {
			status: 429,
			headers: { ...json, "retry-after": "30" },
			body: '{"message": "You are being rate limited.", "retry_after": 30}',
		});
		expect(fact).toMatchObject({
			ok: false,
			why: {
				reason: "rate-limited",
				service: "Discord",
				resetAt: "2026-12-13T12:00:30.000Z",
			},
		});
	});

	it.each([
		["a server error", 500, "network"],
		["a refusal", 403, "forbidden"],
	])("%s is an unavailable fact", async (_what, status, reason) => {
		const fact = await ask(play, { status, headers: html, body: "" });
		expect(fact).toMatchObject({ ok: false, why: { reason } });
	});

	it.each([
		["a TestFlight page", testflight],
		["a Google Play page", play],
	])(
		"%s is not asked for in a browser, which may not read it",
		async (_what, target) => {
			const transport = FixtureTransport.fromRecordings([], "browser");
			expect(await getStanding(transport, target, { now })).toMatchObject({
				ok: false,
				why: { reason: "browser-cors" },
				source: { url: standingPage(target) },
			});
			expect(transport.requested).toEqual([]);
		},
	);

	it.each([
		[
			"Apple's lookup",
			appStore,
			JSON.stringify({ resultCount: 1, results: [{ trackName: "Thing" }] }),
		],
		["Discord's invite endpoint", discord, JSON.stringify({ code: "AbCdEf" })],
	])(
		"%s is asked for in a browser, which may read it",
		async (_what, target, body) => {
			const transport = FixtureTransport.fromRecordings(
				[
					{
						url: standingAddress(target),
						status: 200,
						headers: json,
						body,
					},
				],
				"browser",
			);
			expect(await getStanding(transport, target, { now })).toMatchObject({
				ok: true,
				value: { state: "open" },
			});
			expect(transport.requested).toEqual([standingAddress(target)]);
		},
	);

	it("a request a browser may not read keeps its reason", async () => {
		const fact = await ask(play, { error: { reason: "browser-cors" } });
		expect(fact).toEqual({
			ok: false,
			why: { reason: "browser-cors" },
			source: {
				label: "Google Play",
				url: "https://play.google.com/store/apps/details?id=com.example.app",
				readAt: "2026-12-13T12:00:00.000Z",
			},
		});
	});
});
