import { describe, expect, it } from "vitest";
import { addressKey, mentionsAddress } from "./address.ts";

describe("addressKey", () => {
	it.each([
		["https://example.com", "example.com"],
		["https://www.Example.com/", "example.com"],
		["http://example.com/app/", "example.com/app"],
		["example.com/app", "example.com/app"],
		["https://example.com/app#top", "example.com/app"],
		["https://example.com/app?level=2", "example.com/app?level=2"],
		["https://example.com:8080/x", "example.com:8080/x"],
		["https://Example.com/My%20App", "example.com/my app"],
		["  https://example.com/x  ", "example.com/x"],
		["https://user.github.io/repo/", "user.github.io/repo"],
	])("%j is %j", (input, key) => {
		expect(addressKey(input)).toBe(key);
	});

	it.each(["", "   ", "localhost", "not a url", "https://"])(
		"%j is not an address",
		(input) => {
			expect(addressKey(input)).toBeUndefined();
		},
	);
});

describe("mentionsAddress", () => {
	const url = "https://me.github.io/tuido/";

	it.each([
		["a Markdown link", "Try it [here](https://me.github.io/tuido/) now."],
		["a link without the trailing slash", "[x](https://me.github.io/tuido)"],
		["http instead of https", "see http://me.github.io/tuido/"],
		["a pasted address with no scheme", "play at me.github.io/tuido today"],
		["a different case", "https://ME.github.io/Tuido/"],
		["an address ending a sentence", "Play it at https://me.github.io/tuido."],
		["an HTML link", '<a href="https://me.github.io/tuido/">play</a>'],
		["a link with a fragment", "https://me.github.io/tuido/#about"],
		["an address in parentheses", "(me.github.io/tuido)"],
	])("finds it in %s", (_, text) => {
		expect(mentionsAddress(text, url)).toBe(true);
	});

	it.each([
		["another path", "https://me.github.io/other/"],
		["a longer path", "https://me.github.io/tuido-two/"],
		["a deeper page", "https://me.github.io/tuido/docs"],
		["another host", "https://you.github.io/tuido/"],
		["a longer host", "https://notme.github.io/tuido/"],
		["a subdomain", "https://docs.me.github.io/tuido/"],
		["nothing", "No link at all."],
	])("does not find it in %s", (_, text) => {
		expect(mentionsAddress(text, url)).toBe(false);
	});

	it("finds a bare host, www or not, but not a page of it", () => {
		expect(
			mentionsAddress("visit https://www.example.com/", "example.com"),
		).toBe(true);
		expect(mentionsAddress("visit example.com/pricing", "example.com")).toBe(
			false,
		);
	});

	it("finds a later mention after an earlier longer one", () => {
		const text =
			"https://me.github.io/tuido-two/ and https://me.github.io/tuido/";
		expect(mentionsAddress(text, url)).toBe(true);
	});

	it("finds nothing for an empty or invalid address", () => {
		expect(mentionsAddress("anything", "")).toBe(false);
		expect(mentionsAddress("anything", "not a url")).toBe(false);
	});
});
