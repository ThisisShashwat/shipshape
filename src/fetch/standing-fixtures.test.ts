// Recorded: how TestFlight, Apple's lookup, Google Play and Discord answered on 2026-12-13
// (fixtures/standings, see fixtures/NOTICE.md).
import { describe, expect, it } from "vitest";
import type { StandingTarget } from "../model/standing.ts";
import { loadFixtures, standingsFolder } from "./fixture-disk.ts";
import { getStanding } from "./standing.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");

async function ask(target: Omit<StandingTarget, "link">) {
	const transport = await loadFixtures([standingsFolder]);
	return getStanding(
		transport,
		{ ...target, link: `https://example.org/${target.id}` },
		{ now },
	);
}

describe("TestFlight, as recorded", () => {
	it("a beta that invites you to join is open, with its name", async () => {
		expect(await ask({ service: "testflight", id: "1Arf1UKR" })).toMatchObject({
			ok: true,
			value: { state: "open", name: "Termio: Agentic Terminal" },
		});
	});

	it("a beta that takes no new testers is closed", async () => {
		expect(await ask({ service: "testflight", id: "kZU2j445" })).toMatchObject({
			ok: true,
			value: {
				state: "closed",
				said: "This beta isn't accepting any new testers right now",
			},
		});
	});

	it("a code TestFlight does not have is missing", async () => {
		expect(await ask({ service: "testflight", id: "ZZZZZZZZ" })).toMatchObject({
			ok: true,
			value: { state: "missing" },
		});
	});
});

describe("Apple's lookup, as recorded", () => {
	it("a listed app is open in the store the link names, and in the default one", async () => {
		expect(
			await ask({ service: "app-store", id: "6746388723", country: "de" }),
		).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "wBlock: Ad Blocker for Safari",
				said: "The DE App Store lists wBlock: Ad Blocker for Safari",
			},
		});
		expect(await ask({ service: "app-store", id: "6746388723" })).toMatchObject(
			{
				ok: true,
				value: { state: "open", said: expect.stringContaining("US") },
			},
		);
	});

	it("an id that is not listed is missing, and says which store was asked when the link names none", async () => {
		expect(
			await ask({ service: "app-store", id: "9999999999", country: "de" }),
		).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				said: "Apple's lookup finds no app with this id in the DE App Store",
			},
		});
		const unnamed = await ask({ service: "app-store", id: "9999999999" });
		expect(unnamed).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				assumed: "the US App Store (the link names no country)",
			},
		});
	});
});

describe("Google Play, as recorded", () => {
	it("a listed app is open, with the store's name for it", async () => {
		expect(
			await ask({ service: "play-store", id: "moe.kopuz.kopuz" }),
		).toMatchObject({ ok: true, value: { state: "open", name: "Kopuz" } });
	});

	it("a package that is not listed answered 404 and is missing", async () => {
		expect(
			await ask({ service: "play-store", id: "shipshape.fixture.nosuchapp" }),
		).toMatchObject({ ok: true, value: { state: "missing" } });
	});
});

describe("Discord's invite endpoint, as recorded", () => {
	it("a community's permanent invite is open, with its name and no end date", async () => {
		const fact = await ask({ service: "discord-invite", id: "elixir" });
		expect(fact).toMatchObject({
			ok: true,
			value: { state: "open", name: "Elixir Language" },
		});
		expect(fact.ok && "expires" in fact.value).toBe(false);
	});

	it("an invite with an end date says it", async () => {
		expect(
			await ask({ service: "discord-invite", id: "epjZXhukK" }),
		).toMatchObject({
			ok: true,
			value: {
				state: "open",
				name: "Slop Goblins",
				expires: "2027-01-09T18:55:58+00:00",
			},
		});
	});

	it("an expired invite is closed and an unknown one is missing", async () => {
		expect(
			await ask({ service: "discord-invite", id: "NHgNh7HJ6M" }),
		).toMatchObject({
			ok: true,
			value: { state: "closed", said: "Discord says: Invite is expired" },
		});
		expect(
			await ask({ service: "discord-invite", id: "zzzzzzzzzzz" }),
		).toMatchObject({
			ok: true,
			value: { state: "missing", said: "Discord says: Unknown Invite" },
		});
	});
});
