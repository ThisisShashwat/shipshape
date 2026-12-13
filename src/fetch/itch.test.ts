// Synthetic: every answer here is written in the test, in the shape of what itch.io's public data
// answered on 2026-12-13. The recorded answers are tested in itch-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { getItchListing, itchDataAddress, itchGamePage } from "./itch.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");
const json = { "content-type": "application/json" };
const target = { creator: "someone", game: "thing" };

function ask(reply: Partial<Recorded>, game = target) {
	const transport = FixtureTransport.fromRecordings([
		{ url: itchDataAddress(game), status: 200, headers: json, ...reply },
	]);
	return getItchListing(transport, game, { now });
}

describe("the addresses of a game", () => {
	it("the data is at the game's page and data.json", () => {
		expect(itchGamePage(target)).toBe("https://someone.itch.io/thing");
		expect(itchDataAddress(target)).toBe(
			"https://someone.itch.io/thing/data.json",
		);
	});

	it("a game name is encoded as a path segment", () => {
		expect(itchDataAddress({ creator: "someone", game: "a b/c" })).toBe(
			"https://someone.itch.io/a%20b%2Fc/data.json",
		);
	});
});

describe("itch.io's data for a game", () => {
	it("a game itch.io has is found, with its title and price", async () => {
		const fact = await ask({
			body: JSON.stringify({ title: "Thing", price: "$0.00", id: 1 }),
		});
		expect(fact).toEqual({
			ok: true,
			value: { found: true, title: "Thing", price: "$0.00" },
			source: {
				label: "itch.io's data for the game",
				url: "https://someone.itch.io/thing",
				readAt: "2026-12-13T12:00:00.000Z",
			},
		});
	});

	it("a game with no price in its data is found without one", async () => {
		const fact = await ask({ body: JSON.stringify({ title: "Thing" }) });
		expect(fact).toMatchObject({
			ok: true,
			value: { found: true, title: "Thing" },
		});
		expect(fact.ok && "price" in fact.value).toBe(false);
	});

	it.each([
		["invalid game", "game"],
		["invalid user", "creator"],
	])(
		"a 404 that says %s is an answer: the %s is not there",
		async (error, missing) => {
			const fact = await ask({
				status: 404,
				body: JSON.stringify({ errors: [error] }),
			});
			expect(fact).toMatchObject({
				ok: true,
				value: { found: false, missing },
			});
		},
	);

	it.each([
		["a title that is no text", { status: 200, body: '{"title": 5}' }],
		["no title", { status: 200, body: "{}" }],
		["an empty title", { status: 200, body: '{"title": ""}' }],
		["a page of HTML", { status: 200, body: "<html>hello</html>" }],
		["JSON that is null", { status: 200, body: "null" }],
		["a 404 of HTML", { status: 404, body: "<html>not found</html>" }],
		["a 404 with other errors", { status: 404, body: '{"errors":["nope"]}' }],
		[
			"a 404 with errors of the wrong kind",
			{ status: 404, body: '{"errors":"invalid game"}' },
		],
	])("%s is not game data", async (_what, reply) => {
		expect(await ask(reply)).toMatchObject({
			ok: false,
			why: {
				reason: "network",
				detail: "itch.io answered with something that is not data about a game",
			},
		});
	});

	it("a limit is a rate limit of itch.io, with the time it ends", async () => {
		const fact = await ask({
			status: 429,
			headers: { "retry-after": "60" },
			body: "<html>429 Too Many Requests</html>",
		});
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "rate-limited", service: "itch.io" },
		});
	});

	it("another status is named, not guessed at", async () => {
		expect(await ask({ status: 502, body: "" })).toMatchObject({
			ok: false,
			why: { reason: "network", detail: "itch.io answered 502" },
		});
		expect(await ask({ status: 403, body: "" })).toMatchObject({
			ok: false,
			why: { reason: "forbidden" },
		});
	});

	it("an answer cut at the cap is too large to be game data", async () => {
		const fact = await ask({ body: '{"title":"Thi', truncated: true });
		expect(fact).toMatchObject({ ok: false, why: { reason: "too-large" } });
	});

	it("a request a browser could not get is not blamed on the browser's limit", async () => {
		const fact = await ask({ error: { reason: "browser-cors" } });
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network", detail: expect.stringContaining("limiting") },
		});
	});

	it("any other reason a request failed is kept", async () => {
		expect(await ask({ error: { reason: "timeout" } })).toMatchObject({
			ok: false,
			why: { reason: "timeout" },
		});
		expect(
			await ask({
				error: { reason: "network", detail: "the browser is offline" },
			}),
		).toMatchObject({
			ok: false,
			why: { reason: "network", detail: "the browser is offline" },
		});
	});

	it("asks once, for the data address, and nothing else", async () => {
		const asked: string[] = [];
		const base = FixtureTransport.fromRecordings([
			{
				url: itchDataAddress(target),
				status: 200,
				headers: json,
				body: '{"title":"Thing"}',
			},
		]);
		const transport = {
			...base,
			kind: base.kind,
			get: (url: string, options?: Parameters<typeof base.get>[1]) => {
				asked.push(url);
				return base.get(url, options);
			},
		} as unknown as FixtureTransport;
		await getItchListing(transport, target, { now });
		expect(asked).toEqual(["https://someone.itch.io/thing/data.json"]);
	});
});
