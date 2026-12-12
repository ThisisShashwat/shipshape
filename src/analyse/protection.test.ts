import { describe, expect, it } from "vitest";
import {
	protectionInHeaders,
	protectionInTitle,
	protectionSigns,
} from "./protection.ts";

describe("protectionInHeaders", () => {
	it.each([
		[{ "cf-mitigated": "challenge" }, "Cloudflare (cf-mitigated: challenge)"],
		[
			{ "x-amzn-waf-action": "captcha" },
			"AWS WAF (x-amzn-waf-action: captcha)",
		],
		[
			{ "x-amzn-waf-action": "Challenge" },
			"AWS WAF (x-amzn-waf-action: challenge)",
		],
		[
			{ "x-vercel-mitigated": "challenge" },
			"Vercel (x-vercel-mitigated: challenge)",
		],
	])("%j is a sign", (headers, sign) => {
		expect(protectionInHeaders(headers)).toEqual([sign]);
	});

	it.each<Record<string, string>>([
		{},
		{ server: "cloudflare" },
		// a deny is not a challenge a person could pass
		{ "x-vercel-mitigated": "deny" },
		{ "x-amzn-waf-action": "allow" },
		{ "cf-mitigated": "" },
	])("%j is none", (headers) => {
		expect(protectionInHeaders(headers)).toEqual([]);
	});
});

describe("protectionInTitle", () => {
	it.each([
		["Just a moment...", "Cloudflare"],
		["  just a moment...  ", "Cloudflare"],
		["Attention Required! | Cloudflare", "Cloudflare"],
		["Vercel Security Checkpoint", "Vercel"],
		["Making sure you're not a bot!", "Anubis"],
		["Making sure you’re not a bot!", "Anubis"],
	])("%j is a %s page", (title, service) => {
		const signs = protectionInTitle(title);
		expect(signs).toHaveLength(1);
		expect(signs[0]).toContain(service);
		expect(signs[0]).toContain("the page is titled");
	});

	it.each([
		undefined,
		"",
		"Just a moment of your time",
		"Hiper: a tool",
		"Wait a moment",
	])("%j is not", (title) => {
		expect(protectionInTitle(title)).toEqual([]);
	});
});

describe("protectionSigns", () => {
	it("joins the signs of the headers and the title, once each", () => {
		const signs = protectionSigns(
			{ "cf-mitigated": "challenge" },
			"Just a moment...",
		);
		expect(signs).toEqual([
			"Cloudflare (cf-mitigated: challenge)",
			'Cloudflare (the page is titled "Just a moment...")',
		]);
	});

	it("is empty for an ordinary page", () => {
		expect(protectionSigns({ server: "GitHub.com" }, "Snake game")).toEqual([]);
	});
});
