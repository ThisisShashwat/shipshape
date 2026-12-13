// Recorded: how TestFlight, Apple's lookup, Google Play, Discord, the Chrome Web Store, the Steam
// Workshop and Roblox answered on 2026-12-13 (fixtures/standings, see fixtures/NOTICE.md).
import { describe, expect, it } from "vitest";
import type { CoreTarget, MoreTarget } from "../model/standing.ts";
import { loadFixtures, standingsFolder } from "./fixture-disk.ts";
import { getStanding } from "./standing.ts";
import { getMoreStanding } from "./standing-more.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");

async function ask(target: Omit<CoreTarget, "link">) {
	const transport = await loadFixtures([standingsFolder]);
	return getStanding(
		transport,
		{ ...target, link: `https://example.org/${target.id}` },
		{ now },
	);
}

async function askMore(target: Omit<MoreTarget, "link">) {
	const transport = await loadFixtures([standingsFolder]);
	return getMoreStanding(
		transport,
		{ ...target, link: `https://example.org/${target.id}` },
		{ now },
	);
}

describe("TestFlight, as recorded", () => {
	it("a beta that invites you to join is open, with its name", async () => {
		expect(
			await askMore({ service: "testflight", id: "1Arf1UKR" }),
		).toMatchObject({
			ok: true,
			value: { state: "open", name: "Termio: Agentic Terminal" },
		});
	});

	it("a beta that takes no new testers is closed", async () => {
		expect(
			await askMore({ service: "testflight", id: "kZU2j445" }),
		).toMatchObject({
			ok: true,
			value: {
				state: "closed",
				said: "This beta isn't accepting any new testers right now",
			},
		});
	});

	it("a code TestFlight does not have is missing", async () => {
		expect(
			await askMore({ service: "testflight", id: "ZZZZZZZZ" }),
		).toMatchObject({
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
			await askMore({ service: "play-store", id: "moe.kopuz.kopuz" }),
		).toMatchObject({ ok: true, value: { state: "open", name: "Kopuz" } });
	});

	it("a package that is not listed answered 404 and is missing", async () => {
		expect(
			await askMore({
				service: "play-store",
				id: "shipshape.fixture.nosuchapp",
			}),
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

describe("the Chrome Web Store, as recorded", () => {
	it("a listed extension is open, with the store's name for it", async () => {
		expect(
			await askMore({
				service: "chrome-web-store",
				id: "ddkjiahejlhfcafbddmgiahcphecmpfh",
			}),
		).toMatchObject({
			ok: true,
			value: { state: "open", name: "uBlock Origin Lite" },
		});
	});

	it("an id the store does not have gets the empty page and is missing", async () => {
		expect(
			await askMore({
				service: "chrome-web-store",
				id: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
			}),
		).toMatchObject({ ok: true, value: { state: "missing" } });
	});
});

describe("Roblox, as recorded", () => {
	it("a game anyone can open is open, with its name", async () => {
		expect(
			await askMore({ service: "roblox", id: "2848381272" }),
		).toMatchObject({
			ok: true,
			value: { state: "open", name: "Traitor!" },
		});
	});

	it("a place Roblox does not have ends in its error page and is missing", async () => {
		expect(await askMore({ service: "roblox", id: "1" })).toMatchObject({
			ok: true,
			value: {
				state: "missing",
				said: "Roblox answered 404: there is no game at this link",
			},
		});
	});
});

describe("the Steam Workshop, as recorded", () => {
	it("an item anyone can see is open, with its name", async () => {
		expect(
			await askMore({ service: "steam-workshop", id: "131759821" }),
		).toMatchObject({ ok: true, value: { state: "open", name: "VJ Base" } });
	});

	it("an id with no item is a 500 with the bare title and is missing", async () => {
		expect(
			await askMore({ service: "steam-workshop", id: "99999999999" }),
		).toMatchObject({ ok: true, value: { state: "missing" } });
	});
});
