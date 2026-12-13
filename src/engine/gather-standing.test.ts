// What a check asks of TestFlight, Apple's lookup, Google Play and Discord. The answers of the
// services are real (fixtures/standings, 2026-12-13); the page of the Playable URL, which a browser
// may not read, is the failure a browser gives. The Code URL is not a repository link, so nothing is
// read from GitHub.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	type FixtureIndex,
	FixtureTransport,
	type Recorded,
} from "../fetch/fixture.ts";
import { standingsFolder } from "../fetch/fixture-disk.ts";
import type { ProjectType } from "../model/project-type.ts";
import { checkSubmission } from "./check.ts";
import { gather } from "./gather.ts";

const clock = () => new Date("2026-12-13T12:00:00Z");

/** An answer a browser may not read: the request fails. */
const refused = (url: string): Recorded => ({
	url,
	status: 0,
	headers: {},
	error: { reason: "browser-cors" },
});

/** The recorded answers, with these in front of them (in memory, by address). */
async function transportWith(
	kind: "browser" | "node",
	...answers: Recorded[]
): Promise<FixtureTransport> {
	const recorded = JSON.parse(
		await readFile(join(standingsFolder, "index.json"), "utf8"),
	) as FixtureIndex;
	const memory = new Map<string, string>();
	const index: FixtureIndex = {};
	for (const [position, answer] of answers.entries()) {
		index[answer.url] = `memory:${position}`;
		memory.set(`memory:${position}`, JSON.stringify(answer));
	}
	for (const [url, file] of Object.entries(recorded)) {
		index[url] ??= join(standingsFolder, file);
	}
	return new FixtureTransport(
		index,
		(file) =>
			memory.has(file)
				? Promise.resolve(memory.get(file) ?? "")
				: readFile(file, "utf8"),
		kind,
	);
}

const submissionFor = (
	playableUrl: string,
	types: ProjectType[],
	description?: string,
) => ({
	codeUrl: "not a repository link",
	playableUrl,
	types,
	...(description === undefined ? {} : { description }),
});

const testflight = (code: string) =>
	`https://testflight.apple.com/join/${code}`;
const invite = (code: string) => `https://discord.gg/${code}`;
const installLink =
	"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot";

async function ruleOf(
	transport: FixtureTransport,
	submission: ReturnType<typeof submissionFor>,
	ruleId: string,
) {
	const { report } = await checkSubmission(submission, transport, {
		now: clock,
		toolVersion: "0.0.0-test",
	});
	return report.results.find((result) => result.ruleId === ruleId);
}

describe("gather asks TestFlight, Apple's lookup and Google Play about the Playable URL of a mobile app", () => {
	it("reads a TestFlight beta, and keeps what the page said", async () => {
		const link = testflight("1Arf1UKR");
		const transport = await transportWith("node");
		const facts = await gather(submissionFor(link, ["mobile-app"]), transport, {
			now: clock,
		});
		expect(facts.standings).toEqual([
			{
				link,
				fact: expect.objectContaining({
					ok: true,
					value: expect.objectContaining({
						service: "testflight",
						state: "open",
						name: "Termio: Agentic Terminal",
					}),
					source: expect.objectContaining({ url: link }),
				}),
			},
		]);
		expect(transport.unrecorded).toEqual([]);
	});

	it("reads Apple's lookup for the store the link names, with the page refused to a browser", async () => {
		const link = "https://apps.apple.com/de/app/thing/id6746388723";
		const transport = await transportWith("browser", refused(link));
		const facts = await gather(submissionFor(link, ["mobile-app"]), transport, {
			now: clock,
		});
		expect(transport.requested).toContain(
			"https://itunes.apple.com/lookup?id=6746388723&country=de",
		);
		expect(facts.standings?.[0]?.fact).toMatchObject({
			ok: true,
			value: { state: "open", name: "wBlock: Ad Blocker for Safari" },
		});
	});

	it("asks nothing for a link it has no reader for, or for a project of another type", async () => {
		const testing = "https://play.google.com/apps/testing/com.example.app";
		const transport = await transportWith("browser", refused(testing));
		const facts = await gather(
			submissionFor(testing, ["mobile-app"]),
			transport,
			{ now: clock },
		);
		expect(facts.standings).toBeUndefined();
		const web = await transportWith("node");
		const other = await gather(
			submissionFor(testflight("1Arf1UKR"), ["web-app"]),
			web,
			{ now: clock },
		);
		expect(other.standings).toBeUndefined();
		// Only the Playable URL itself is asked (its probe and its page), never a service's other address.
		expect(new Set(web.requested)).toEqual(new Set([testflight("1Arf1UKR")]));
	});
});

describe("MOB-DEMO-FORM on a store or test release link, on recorded answers", () => {
	const form = (link: string, more: Recorded[] = []) =>
		transportWith("node", ...more).then((transport) =>
			ruleOf(transport, submissionFor(link, ["mobile-app"]), "MOB-DEMO-FORM"),
		);

	it("passes for a beta that invites you to join", async () => {
		expect(await form(testflight("1Arf1UKR"))).toMatchObject({
			status: "pass",
			summary: expect.stringContaining("Termio: Agentic Terminal"),
		});
	});

	it("fails for a beta that takes no new testers, and for a code TestFlight does not have", async () => {
		expect(await form(testflight("kZU2j445"))).toMatchObject({
			status: "fail",
			summary: expect.stringContaining("isn't accepting any new testers"),
		});
		expect(await form(testflight("ZZZZZZZZ"))).toMatchObject({
			status: "fail",
		});
	});

	it("passes for a Google Play app and fails for a package that is not there", async () => {
		const listed =
			"https://play.google.com/store/apps/details?id=moe.kopuz.kopuz";
		const missing =
			"https://play.google.com/store/apps/details?id=shipshape.fixture.nosuchapp";
		const answer = (url: string, status: number): Recorded => ({
			url,
			status,
			headers: { "content-type": "text/html" },
			body: "",
		});
		expect(await form(listed, [answer(listed, 200)])).toMatchObject({
			status: "pass",
			summary: expect.stringContaining("Kopuz"),
		});
		expect(await form(missing, [answer(missing, 404)])).toMatchObject({
			status: "fail",
		});
	});

	it("asks a person for an App Store link with no country that the US store does not list", async () => {
		const link = "https://apps.apple.com/app/id9999999999";
		expect(
			await form(link, [{ url: link, status: 200, headers: {}, body: "" }]),
		).toMatchObject({ status: "review", review: { kind: "question" } });
	});
});

describe("gather asks Discord about the invites of a bot", () => {
	const bot = (description: string) =>
		submissionFor(installLink, ["bot"], description);
	const answered = (transport: FixtureTransport) =>
		transport.requested.filter((url) => url.includes("/api/v10/invites/"));

	it("reads each invite in the description, once, and no more than three", async () => {
		const transport = await transportWith("node", refused(installLink));
		const facts = await gather(
			bot(
				`Test it: ${invite("elixir")} ${invite("elixir")} ${invite("NHgNh7HJ6M")} ${invite("zzzzzzzzzzz")} ${invite("epjZXhukK")}`,
			),
			transport,
			{ now: clock },
		);
		expect(facts.standings?.map((read) => read.link)).toEqual([
			invite("elixir"),
			invite("NHgNh7HJ6M"),
			invite("zzzzzzzzzzz"),
		]);
		expect(answered(transport)).toHaveLength(3);
	});

	it("asks nothing when the description has no invite", async () => {
		const transport = await transportWith("node", refused(installLink));
		const facts = await gather(bot("A bot."), transport, { now: clock });
		expect(facts.standings).toBeUndefined();
		expect(answered(transport)).toEqual([]);
	});

	it("BOT-TEST-SERVER fails when the only invite is expired, and asks about the bot when one is live", async () => {
		const dead = await ruleOf(
			await transportWith("node", refused(installLink)),
			bot(`Test it: ${invite("NHgNh7HJ6M")}`),
			"BOT-TEST-SERVER",
		);
		expect(dead).toMatchObject({ status: "fail" });
		const live = await ruleOf(
			await transportWith("node", refused(installLink)),
			bot(`Test it: ${invite("elixir")} (${invite("NHgNh7HJ6M")} is old)`),
			"BOT-TEST-SERVER",
		);
		expect(live).toMatchObject({
			status: "review",
			summary: expect.stringContaining(
				"The invite works (Discord shows the invite to Elixir Language)",
			),
		});
	});
});

describe("EXT-STORE and GAME-ROBLOX on recorded answers of the Chrome Web Store and Roblox", () => {
	const chrome = (id: string) =>
		`https://chromewebstore.google.com/detail/${id}`;

	it("EXT-STORE passes for a listing the store shows and fails for an id it has none for", async () => {
		const listed = await ruleOf(
			await transportWith("node"),
			submissionFor(chrome("ddkjiahejlhfcafbddmgiahcphecmpfh"), [
				"browser-extension",
			]),
			"EXT-STORE",
		);
		expect(listed).toMatchObject({
			status: "pass",
			summary: expect.stringContaining(
				"The Chrome Web Store lists uBlock Origin Lite",
			),
		});
		const missing = await ruleOf(
			await transportWith("node"),
			submissionFor(chrome("a".repeat(32)), ["browser-extension"]),
			"EXT-STORE",
		);
		expect(missing).toMatchObject({
			status: "fail",
			summary: expect.stringContaining("no listing for this id"),
		});
	});

	it("GAME-ROBLOX asks about the age for a game that opens and fails for a place Roblox does not have", async () => {
		const open = await ruleOf(
			await transportWith("node"),
			submissionFor("https://www.roblox.com/games/2848381272", ["game-roblox"]),
			"GAME-ROBLOX",
		);
		expect(open).toMatchObject({
			status: "review",
			summary: expect.stringContaining("Roblox shows the game Traitor!"),
		});
		const missing = await ruleOf(
			await transportWith("node"),
			submissionFor("https://www.roblox.com/games/1", ["game-roblox"]),
			"GAME-ROBLOX",
		);
		expect(missing).toMatchObject({ status: "fail" });
	});

	it("a browser is not asked for a Chrome Web Store listing, and says why it could not read it", async () => {
		const link = chrome("ddkjiahejlhfcafbddmgiahcphecmpfh");
		const transport = await transportWith("browser", refused(link));
		const facts = await gather(
			submissionFor(link, ["browser-extension"]),
			transport,
			{ now: clock },
		);
		expect(facts.standings).toEqual([
			{
				link,
				fact: expect.objectContaining({
					ok: false,
					why: { reason: "browser-cors" },
				}),
			},
		]);
		// The probe of the Playable URL is the only request to the store.
		expect(new Set(transport.requested)).toEqual(new Set([link]));
	});
});

describe("MOD-PUBLISHED on recorded answers of the Steam Workshop", () => {
	const item = (id: string) =>
		`https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`;

	it("passes for an item anyone can see and fails for an id with no item", async () => {
		const listed = await ruleOf(
			await transportWith("node"),
			submissionFor(item("131759821"), ["mod-plugin"]),
			"MOD-PUBLISHED",
		);
		expect(listed).toMatchObject({
			status: "pass",
			summary: expect.stringContaining("The Steam Workshop shows VJ Base"),
		});
		const missing = await ruleOf(
			await transportWith("node"),
			submissionFor(item("99999999999"), ["mod-plugin"]),
			"MOD-PUBLISHED",
		);
		expect(missing).toMatchObject({
			status: "fail",
			summary: expect.stringContaining("answered 500"),
		});
	});
});
