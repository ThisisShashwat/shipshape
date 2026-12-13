// Synthetic: every answer here is written in the test, in the shape of what Apple's lookup and
// Discord answered on 2026-12-13 (TestFlight, Google Play and the others are in
// standing-more.test.ts). The recorded answers are tested in standing-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import type { CoreTarget } from "../model/standing.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { getStanding, standingAddress, standingPage } from "./standing.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");
const json = { "content-type": "application/json" };

const appStore: CoreTarget = {
	service: "app-store",
	link: "https://apps.apple.com/de/app/thing/id1234567890",
	id: "1234567890",
	country: "de",
};
const appStoreNoCountry: CoreTarget = {
	service: "app-store",
	link: "https://apps.apple.com/app/id1234567890",
	id: "1234567890",
};
const discord: CoreTarget = {
	service: "discord-invite",
	link: "https://discord.gg/AbCdEf",
	id: "AbCdEf",
};

function ask(target: CoreTarget, reply: Partial<Recorded>) {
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

describe("the addresses asked for a link", () => {
	it.each([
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
		const fact = await ask(appStore, { status, headers: json, body: "" });
		expect(fact).toMatchObject({ ok: false, why: { reason } });
	});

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
		const fact = await ask(appStore, { error: { reason: "browser-cors" } });
		expect(fact).toEqual({
			ok: false,
			why: { reason: "browser-cors" },
			source: {
				label: "the App Store",
				url: "https://apps.apple.com/de/app/id1234567890",
				readAt: "2026-12-13T12:00:00.000Z",
			},
		});
	});
});
