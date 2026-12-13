import { describe, expect, it } from "vitest";
import { protectionOfPage } from "../analyse/protection.ts";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import { loadFixtures, pagesFolder } from "../fetch/fixture-disk.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Fact } from "../model/fact.ts";
import type { ProbeFacts } from "../model/playable.ts";
import type { Submission } from "../model/submission.ts";
import { playableFacts, readPage, readProbe } from "./gather-playable.ts";
import { neededFacts } from "./plan.ts";
import { limiter } from "./pool.ts";
import type { Reader } from "./reader.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");
const html = "text/html; charset=utf-8";

function readerFor(transport: Transport): Reader {
	return {
		// Nothing here reads GitHub: the Playable URL reads must not need it.
		host: undefined as unknown as Reader["host"],
		github: undefined as unknown as Reader["github"],
		transport,
		run: limiter(3),
		now: clock,
		stopped: {},
	};
}

const submissionOf = (playableUrl: string): Submission => ({
	codeUrl: "https://github.com/o/r",
	playableUrl,
});

const page = (
	url: string,
	body: string,
	more: Partial<Recorded> = {},
): Recorded => ({
	url,
	status: 200,
	headers: { "content-type": html },
	body,
	timing: { firstByteMs: 100, totalMs: 120 },
	...more,
});

describe("what the rules need", () => {
	it("the probe is needed whatever the type, so gather always reads it", () => {
		for (const types of [[], ["web-app"], ["cli"], ["hardware"]] as const) {
			expect(neededFacts(types).has("playable"), types.join()).toBe(true);
		}
	});
});

describe("readProbe", () => {
	it("asks the normalised address once and keeps what came back", async () => {
		const transport = FixtureTransport.fromRecordings([
			page("https://app.example.com/", "<title>x</title>"),
		]);
		const fact = await readProbe(
			readerFor(transport),
			submissionOf("  https://app.example.com  "),
		);
		expect(transport.requested).toEqual(["https://app.example.com/"]);
		expect(fact).toMatchObject({
			ok: true,
			value: { readable: true, status: 200 },
		});
	});

	it.each(["", "   ", "not a link", "ftp://example.com/x", "http://[::1]/"])(
		"does not ask for %j",
		async (text) => {
			const transport = FixtureTransport.fromRecordings([]);
			const fact = await readProbe(readerFor(transport), submissionOf(text));
			expect(transport.requested).toEqual([]);
			expect(fact).toMatchObject({
				ok: false,
				why: { reason: "invalid-link" },
			});
		},
	);

	it("is not stopped by a GitHub rate limit that is already in force", async () => {
		const transport = FixtureTransport.fromRecordings([
			page("https://app.example.com/", ""),
		]);
		const reader = readerFor(transport);
		reader.stopped.why = { reason: "rate-limited" };
		const fact = await readProbe(
			reader,
			submissionOf("https://app.example.com/"),
		);
		expect(fact.ok).toBe(true);
	});
});

describe("readPage", () => {
	const probeOf = (value: ProbeFacts): Fact<ProbeFacts> => ({
		ok: true,
		value,
		source: { label: "Playable URL", url: "x", readAt: "x" },
	});
	const readable: ProbeFacts = {
		readable: true,
		url: "https://app.example.com/",
		status: 200,
		redirects: [],
		timing: { firstByteMs: 1, totalMs: 2 },
		headers: {},
	};

	it("reads the page after a probe that could read, and looks into it", async () => {
		const transport = FixtureTransport.fromRecordings([
			page(
				"https://app.example.com/",
				'<title>Hi</title><form action="/in"><input type="password"></form>',
			),
		]);
		const fact = await readPage(
			readerFor(transport),
			submissionOf("https://app.example.com/"),
			probeOf(readable),
		);
		expect(fact).toMatchObject({
			ok: true,
			value: {
				url: "https://app.example.com/",
				status: 200,
				html: true,
				title: "Hi",
				passwordFields: 1,
				forms: [{ action: "https://app.example.com/in", method: "get" }],
				truncated: false,
				contentType: html,
			},
		});
		expect(fact.source.label).toBe("Playable URL page");
	});

	it("says the page was not read, and why, when the probe failed", async () => {
		const transport = FixtureTransport.fromRecordings([]);
		const failed: Fact<ProbeFacts> = {
			ok: false,
			why: { reason: "timeout" },
			source: { label: "Playable URL", url: "x", readAt: "x" },
		};
		const fact = await readPage(
			readerFor(transport),
			submissionOf("https://app.example.com/"),
			failed,
		);
		expect(fact).toMatchObject({ ok: false, why: { reason: "timeout" } });
		expect(transport.requested).toEqual([]);
	});

	it("says the page was not read, and why, when a browser could not read the probe", async () => {
		const transport = FixtureTransport.fromRecordings([]);
		const fact = await readPage(
			readerFor(transport),
			submissionOf("https://app.example.com/"),
			probeOf({ readable: false, why: { reason: "browser-cors" } }),
		);
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "browser-cors" },
		});
		expect(transport.requested).toEqual([]);
	});

	describe("an itch.io page that answered with an error", () => {
		const itch = "https://someone.itch.io/a-game";
		const read = async (status: number) => {
			const transport = FixtureTransport.fromRecordings([
				page(itch, "<title>Slow down</title>", { status }),
			]);
			return readPage(
				readerFor(transport),
				submissionOf(itch),
				probeOf({ ...readable, url: itch, status }),
			);
		};

		it("is not read as a game page that lists nothing: a 429 is itch.io's own limit", async () => {
			expect(await read(429)).toMatchObject({
				ok: false,
				why: { reason: "rate-limited", service: "itch.io" },
			});
		});

		it.each([
			[404, "not-found"],
			[403, "forbidden"],
			[503, "network"],
		])("a %i says why it could not be read", async (status, reason) => {
			expect(await read(status)).toMatchObject({ ok: false, why: { reason } });
		});

		it("is still read when it answered 200", async () => {
			expect(await read(200)).toMatchObject({ ok: true });
		});
	});

	describe("a page of any host that answered with an error is not the app's page", () => {
		const app = "https://app.example.com/";
		const login =
			'<title>Sign in</title><form action="/login"><input type="password"><a href="https://discord.gg/abc">Join</a></form>';
		const read = async (status: number, body: string) => {
			const transport = FixtureTransport.fromRecordings([
				page(app, body, { status }),
			]);
			return readPage(
				readerFor(transport),
				submissionOf(app),
				probeOf({ ...readable, status }),
			);
		};

		it("is not read for its form, links or words, and says why", async () => {
			expect(await read(403, login)).toMatchObject({
				ok: false,
				why: { reason: "forbidden" },
			});
			expect(await read(404, login)).toMatchObject({
				ok: false,
				why: { reason: "not-found" },
			});
			expect(await read(503, login)).toMatchObject({
				ok: false,
				why: { reason: "network", detail: "app.example.com answered 503" },
			});
		});

		it("a 429 is the host's own limit, named by the host, not GitHub's", async () => {
			expect(await read(429, login)).toMatchObject({
				ok: false,
				why: { reason: "rate-limited", service: "app.example.com" },
			});
		});

		it("is read as before when it answered 200", async () => {
			expect(await read(200, login)).toMatchObject({
				ok: true,
				value: { passwordFields: 1 },
			});
		});

		it("keeps only the signs of a bot-protection page, in the reason: a challenge is not a dead link", async () => {
			for (const status of [403, 429, 503]) {
				const fact = await read(status, "<title>Just a moment...</title>");
				expect(fact).toMatchObject({
					ok: false,
					why: {
						reason: "bot-protection",
						detail: 'Cloudflare (the page is titled "Just a moment...")',
					},
				});
				expect(protectionOfPage(fact)).toEqual([
					'Cloudflare (the page is titled "Just a moment...")',
				]);
			}
		});

		it("still reads a challenge page that answered 200, as a page with the signs", async () => {
			expect(await read(200, "<title>Just a moment...</title>")).toMatchObject({
				ok: true,
				value: { protection: [expect.stringContaining("Cloudflare")] },
			});
		});
	});

	it("an answer that is not HTML is a page with nothing in it", async () => {
		const transport = FixtureTransport.fromRecordings([
			page("https://app.example.com/", '{"a":1}', {
				headers: { "content-type": "application/json" },
			}),
		]);
		const fact = await readPage(
			readerFor(transport),
			submissionOf("https://app.example.com/"),
			probeOf(readable),
		);
		expect(fact).toMatchObject({
			ok: true,
			value: { html: false, links: [], forms: [], text: "" },
		});
	});
});

describe("playableFacts on recorded pages", () => {
	async function playableOf(url: string, wantPage: boolean) {
		const transport = await loadFixtures([pagesFolder]);
		const reader = readerFor(transport);
		const submission = submissionOf(url);
		const facts = await playableFacts(
			reader,
			submission,
			readProbe(reader, submission),
			wantPage,
		);
		return { facts, transport };
	}

	it("reads only the probe when no rule wants the page", async () => {
		const { facts, transport } = await playableOf(
			"https://ramazancetinkaya.github.io/snake-game/",
			false,
		);
		expect(facts.page).toBeUndefined();
		expect(transport.requested).toEqual([
			"https://ramazancetinkaya.github.io/snake-game/",
		]);
	});

	it("reads a live GitHub Pages site: title, text, no sign-in", async () => {
		const { facts } = await playableOf(
			"https://ramazancetinkaya.github.io/snake-game/",
			true,
		);
		const read = facts.page?.ok ? facts.page.value : undefined;
		expect(read).toMatchObject({
			status: 200,
			html: true,
			truncated: true,
			passwordFields: 0,
			protection: [],
		});
		expect(read?.title).toMatch(/snake/i);
		expect(read?.text.length).toBeGreaterThan(20);
	});

	it("does not read GitHub's own page for a missing page as the app's: the probe has the 404", async () => {
		const { facts } = await playableOf(
			"https://ramazancetinkaya.github.io/snake-game/nothing-here",
			true,
		);
		expect(facts.playable?.ok && facts.playable.value).toMatchObject({
			status: 404,
		});
		expect(facts.page).toMatchObject({
			ok: false,
			why: { reason: "not-found" },
		});
	});

	it("recognises npmjs.com's challenge page from its header and its title, and keeps the signs", async () => {
		const { facts } = await playableOf(
			"https://www.npmjs.com/package/hiper",
			true,
		);
		expect(facts.playable?.ok && facts.playable.value).toMatchObject({
			readable: true,
			status: 403,
			headers: { "cf-mitigated": "challenge", server: "cloudflare" },
		});
		expect(facts.page?.ok).toBe(false);
		expect(protectionOfPage(facts.page)).toEqual([
			"Cloudflare (cf-mitigated: challenge)",
			'Cloudflare (the page is titled "Just a moment...")',
		]);
	});

	it("follows the redirects of the recorded http address on to the page", async () => {
		const { facts } = await playableOf(
			"http://ramazancetinkaya.github.io/snake-game",
			true,
		);
		expect(facts.playable?.ok && facts.playable.value).toMatchObject({
			url: "https://ramazancetinkaya.github.io/snake-game/",
			redirects: [{ status: 301 }, { status: 301 }],
		});
		expect(facts.page?.ok && facts.page.value.url).toBe(
			"https://ramazancetinkaya.github.io/snake-game/",
		);
	});
});
