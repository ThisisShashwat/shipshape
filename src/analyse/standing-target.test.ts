import { describe, expect, it } from "vitest";
import { classifyUrl } from "./classify.ts";
import { discordInvites, standingTarget } from "./standing-target.ts";

const target = (address: string) =>
	standingTarget(classifyUrl(address), address);

describe("what a link asks a service to look up", () => {
	it.each([
		[
			"https://testflight.apple.com/join/AbCd1234",
			{ service: "testflight", id: "AbCd1234" },
		],
		[
			"https://testflight.apple.com/join/AbCd1234/",
			{ service: "testflight", id: "AbCd1234" },
		],
		[
			"https://apps.apple.com/de/app/some-app/id1234567890",
			{ service: "app-store", id: "1234567890", country: "de" },
		],
		[
			"https://apps.apple.com/app/id1234567890?mt=8",
			{ service: "app-store", id: "1234567890" },
		],
		[
			"https://itunes.apple.com/us/app/some-app/id1234567890",
			{ service: "app-store", id: "1234567890", country: "us" },
		],
		[
			"https://play.google.com/store/apps/details?id=com.example.app&hl=en",
			{ service: "play-store", id: "com.example.app" },
		],
		["https://discord.gg/AbCdEf", { service: "discord-invite", id: "AbCdEf" }],
		[
			"https://discord.gg/invite/AbCdEf",
			{ service: "discord-invite", id: "AbCdEf" },
		],
		[
			"https://discord.com/invite/AbCdEf/",
			{ service: "discord-invite", id: "AbCdEf" },
		],
		[
			"https://discordapp.com/invite/some-vanity",
			{ service: "discord-invite", id: "some-vanity" },
		],
		[
			"https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh",
			{ service: "chrome-web-store", id: "ddkjiahejlhfcafbddmgiahcphecmpfh" },
		],
		[
			"https://chromewebstore.google.com/detail/ddkjiahejlhfcafbddmgiahcphecmpfh",
			{ service: "chrome-web-store", id: "ddkjiahejlhfcafbddmgiahcphecmpfh" },
		],
		[
			"https://chrome.google.com/webstore/detail/google-translate/aapbdbdomjkkjkaonfhkkikfgjllcleb",
			{ service: "chrome-web-store", id: "aapbdbdomjkkjkaonfhkkikfgjllcleb" },
		],
		[
			"https://steamcommunity.com/sharedfiles/filedetails/?id=123456789",
			{ service: "steam-workshop", id: "123456789" },
		],
		[
			"https://steamcommunity.com/workshop/filedetails/?id=123456789&searchtext=",
			{ service: "steam-workshop", id: "123456789" },
		],
		[
			"https://www.roblox.com/games/1818/Classic-Crossroads",
			{ service: "roblox", id: "1818" },
		],
		["https://www.roblox.com/en/games/1818", { service: "roblox", id: "1818" }],
	])("%s", (address, expected) => {
		expect(target(address)).toEqual({ link: address, ...expected });
	});

	it.each([
		[
			"a Play testing link (it sends everyone to a sign-in page)",
			"https://play.google.com/apps/testing/com.example.app",
		],
		[
			"a Discord install link",
			"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot",
		],
		[
			"a Slack invite",
			"https://join.slack.com/t/someteam/shared_invite/zt-a-b",
		],
		["a package page", "https://www.npmjs.com/package/left-pad"],
		["a hosted page", "https://someone.github.io/thing"],
		["a Play listing with no package", "https://play.google.com/store/apps"],
		[
			"a Chrome Web Store link whose id is not 32 letters from a to p",
			"https://chromewebstore.google.com/detail/some-extension/not-an-id",
		],
		[
			"a Steam Workshop page with no item",
			"https://steamcommunity.com/sharedfiles/filedetails/",
		],
		["a Roblox page that is no game", "https://www.roblox.com/users/1/profile"],
		["not a link", "testflight.apple.com/join/AbCd1234"],
		["nothing", ""],
	])("%s names nothing to look up", (_what, address) => {
		expect(target(address)).toBeUndefined();
	});
});

describe("the Discord server invites among some addresses", () => {
	const invite = (code: string) => `https://discord.gg/${code}`;

	it("finds the invites, once each, in the order written", () => {
		const found = discordInvites([
			"https://example.org/docs",
			invite("AAA"),
			"https://discord.com/invite/BBB",
			`${invite("AAA")}/`,
			"https://testflight.apple.com/join/AbCd1234",
			"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot",
		]);
		expect(found.map((item) => item.id)).toEqual(["AAA", "BBB"]);
	});

	it("takes no more than the most asked for", () => {
		const addresses = ["A", "B", "C", "D", "E"].map(invite);
		expect(discordInvites(addresses)).toHaveLength(3);
		expect(discordInvites(addresses, 1).map((item) => item.id)).toEqual(["A"]);
	});

	it("finds none in addresses that are not invites", () => {
		expect(discordInvites([])).toEqual([]);
		expect(discordInvites(["https://example.org", "not a link"])).toEqual([]);
	});
});
