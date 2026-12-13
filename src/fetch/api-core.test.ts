// Synthetic: a transport that answers what each test says. What every host's client has in common.
import { describe, expect, it } from "vitest";
import { apiCore } from "./api-core.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { ietfRateLimit } from "./ietf-rate-limit.ts";

const clock = () => new Date("2026-12-12T12:00:00.000Z");

function core(
	options: { ratePrefix?: string; hostName?: string; ietf?: boolean },
	...recordings: Recorded[]
) {
	const transport = FixtureTransport.fromRecordings(recordings);
	return apiCore(transport, {
		hostName: options.hostName ?? "TestHost",
		apiBase: "https://api.test.example",
		accept: "application/json",
		now: clock,
		...(options.ietf ? { readRateLimit: ietfRateLimit } : {}),
		...(options.ratePrefix === undefined
			? {}
			: { ratePrefix: options.ratePrefix }),
	});
}

const reply = (
	url: string,
	status: number,
	body: unknown,
	headers: Record<string, string> = {},
): Recorded => ({ url, status, headers, body: JSON.stringify(body) });

const api = "https://api.test.example/x";

describe("the rate limit", () => {
	const limited = {
		"ratelimit-limit": "500",
		"ratelimit-remaining": "499",
		"ratelimit-reset": "1797130305",
	};

	it("is read from the headers a host sends, under the prefix it uses", async () => {
		const found = core(
			{ ratePrefix: "ratelimit-" },
			reply(api, 200, {}, limited),
		);
		await found.call(api);
		expect(found.rateLimit()).toEqual({
			limit: 500,
			remaining: 499,
			resetAt: "2026-12-13T02:51:45.000Z",
			service: "TestHost",
		});
	});

	it("names the host, unless it is GitHub", async () => {
		const gitlab = core(
			{ ratePrefix: "ratelimit-", hostName: "GitLab" },
			reply(api, 200, {}, limited),
		);
		await gitlab.call(api);
		expect(gitlab.rateLimit()).toMatchObject({ service: "GitLab" });
		const github = core(
			{ ratePrefix: "ratelimit-", hostName: "GitHub" },
			reply(api, 200, {}, limited),
		);
		await github.call(api);
		expect(github.rateLimit()).not.toHaveProperty("service");
	});

	it("is read from the IETF headers of a host that sends them that way, in seconds from now", async () => {
		const found = core(
			{ ietf: true, hostName: "Codeberg" },
			reply(
				api,
				200,
				{},
				{
					ratelimit: '"baseline";r=1999;t=600',
					"ratelimit-policy": '"baseline";q=2000;w=600',
				},
			),
			reply(
				`${api}/2`,
				200,
				{},
				{
					ratelimit: '"baseline";r=1990;t=590',
					"ratelimit-policy": '"baseline";q=2000;w=600',
				},
			),
			reply(
				`${api}/3`,
				200,
				{},
				{
					ratelimit: '"baseline";r=1995;t=580',
					"ratelimit-policy": '"baseline";q=2000;w=600',
				},
			),
		);
		for (const path of [api, `${api}/2`, `${api}/3`]) await found.call(path);
		expect(found.rateLimit()).toMatchObject({
			limit: 2000,
			remaining: 1990,
			service: "Codeberg",
		});
	});

	describe("after a 429", () => {
		// The window the first answer states ends at 12:10, ten minutes after the fixed clock's 12:00.
		const soon = { ...limited, "ratelimit-reset": "1797077400" };

		it("follows the refusal: none left until the time it says, though its headers state no count", async () => {
			const found = core(
				{ ratePrefix: "ratelimit-", hostName: "GitLab" },
				reply(api, 200, {}, soon),
				reply(`${api}/2`, 429, {}, { "retry-after": "3082" }),
			);
			await found.call(api);
			expect(found.rateLimit()).toMatchObject({ remaining: 499 });
			await found.call(`${api}/2`);
			expect(found.rateLimit()).toEqual({
				limit: 500,
				remaining: 0,
				resetAt: "2026-12-12T12:51:22.000Z",
				service: "GitLab",
			});
		});

		it("does not move the reset earlier when the refusal names an earlier time than the window held", async () => {
			const found = core(
				{ ratePrefix: "ratelimit-", hostName: "GitLab" },
				reply(api, 200, {}, limited),
				reply(`${api}/2`, 429, {}, { "retry-after": "60" }),
			);
			await found.call(api);
			await found.call(`${api}/2`);
			expect(found.rateLimit()).toMatchObject({
				remaining: 499,
				resetAt: "2026-12-13T02:51:45.000Z",
			});
		});

		it("leaves no state when no count was known before the refusal", async () => {
			const found = core(
				{ ratePrefix: "ratelimit-", hostName: "GitLab" },
				reply(api, 429, {}, { "retry-after": "3082" }),
			);
			expect(await found.call(api)).toMatchObject({
				ok: false,
				why: { reason: "rate-limited", service: "GitLab" },
			});
			expect(found.rateLimit()).toBeUndefined();
		});
	});

	it("is never kept for a host that sends none", async () => {
		const found = core({}, reply(api, 200, {}, limited));
		await found.call(api);
		expect(found.rateLimit()).toBeUndefined();
	});

	it("is not read from an address outside the API", async () => {
		const other = "https://elsewhere.example/x";
		const found = core(
			{ ratePrefix: "ratelimit-" },
			reply(other, 200, {}, limited),
		);
		await found.call(other);
		expect(found.rateLimit()).toBeUndefined();
	});

	it("keeps the lowest count of a window, and forgets an earlier window", async () => {
		const at = (remaining: number, reset: number) => ({
			"ratelimit-limit": "500",
			"ratelimit-remaining": String(remaining),
			"ratelimit-reset": String(reset),
		});
		const found = core(
			{ ratePrefix: "ratelimit-" },
			reply(`${api}/1`, 200, {}, at(10, 2000)),
			reply(`${api}/2`, 200, {}, at(12, 2000)),
			reply(`${api}/3`, 200, {}, at(9, 1000)),
			reply(`${api}/4`, 200, {}, at(8, 2000)),
		);
		for (const n of [1, 2, 3, 4]) await found.call(`${api}/${n}`);
		expect(found.rateLimit()?.remaining).toBe(8);
	});
});

describe("a status that is not a success", () => {
	it("becomes a reason that names the host when it has none of its own", async () => {
		const found = core({ hostName: "GitLab" }, reply(api, 418, {}));
		expect(await found.call(api)).toMatchObject({
			ok: false,
			status: 418,
			why: { reason: "network", detail: "GitLab answered 418" },
		});
	});

	it("names the host in a rate-limited reason, unless it is GitHub", async () => {
		const gitlab = core(
			{ hostName: "GitLab" },
			reply(api, 429, {}, { "retry-after": "60" }),
		);
		expect(await gitlab.call(api)).toMatchObject({
			ok: false,
			why: { reason: "rate-limited", service: "GitLab" },
		});
		const github = core(
			{ hostName: "GitHub" },
			reply(api, 429, {}, { "retry-after": "60" }),
		);
		expect(await github.call(api)).toMatchObject({
			ok: false,
			why: { reason: "rate-limited" },
		});
		const reply2 = await core(
			{ hostName: "GitHub" },
			reply(api, 429, {}, { "retry-after": "60" }),
		).call(api);
		expect(reply2.ok === false && reply2.why).not.toHaveProperty("service");
	});

	it("is not-found for a 404", async () => {
		const found = core({}, reply(api, 404, {}));
		expect(await found.call(api)).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});
});

describe("readFact", () => {
	const src = (found: ReturnType<typeof core>) =>
		found.source("A thing", "https://example.com/thing");

	it("reads the JSON into a fact with a source", async () => {
		const found = core({}, reply(api, 200, { n: 3 }));
		const fact = await found.readFact(
			src(found),
			api,
			(json) => (json as { n: number }).n,
		);
		expect(fact).toEqual({
			ok: true,
			value: 3,
			source: {
				label: "A thing",
				url: "https://example.com/thing",
				readAt: "2026-12-12T12:00:00.000Z",
			},
		});
	});

	it("says the answer is not JSON, naming the host", async () => {
		const found = core(
			{ hostName: "Codeberg" },
			{
				url: api,
				status: 200,
				headers: {},
				body: "<html>",
			},
		);
		expect(await found.readFact(src(found), api, () => 1)).toMatchObject({
			ok: false,
			why: { detail: "Codeberg sent an answer that is not JSON" },
		});
	});

	it("says it is not what was asked when the reader will not take it", async () => {
		const found = core({ hostName: "GitLab" }, reply(api, 200, []));
		expect(
			await found.readFact(src(found), api, () => undefined),
		).toMatchObject({
			ok: false,
			why: {
				detail: "GitLab sent an answer of a kind shipshape does not read",
			},
		});
	});

	it("lets a status be answered by the caller", async () => {
		const found = core({}, reply(api, 409, {}));
		expect(
			await found.readFact(
				src(found),
				api,
				() => undefined,
				(status) => (status === 409 ? 0 : undefined),
			),
		).toMatchObject({ ok: true, value: 0 });
	});
});
