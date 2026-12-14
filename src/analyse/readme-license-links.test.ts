import { describe, expect, it } from "vitest";
import type { ReadmeLink } from "../model/readme.ts";
import { licenseLinksIn } from "./readme-license-links.ts";

// Synthetic: the links are made by hand.
const linkTo = (url: string): ReadmeLink => ({ url, text: "x", bare: false });
const found = (...urls: string[]) => licenseLinksIn(urls.map(linkTo));

describe("licenseLinksIn", () => {
	it.each([
		["LICENSE", "LICENSE"],
		["./LICENSE.md", "LICENSE.md"],
		["LICENSE#top", "LICENSE"],
		["License.txt?plain=1", "License.txt"],
		["COPYING", "COPYING"],
		["LICENSE-MIT", "LICENSE-MIT"],
		["licenses/mit.txt", "licenses/mit.txt"],
		["/LICENSE", "LICENSE"],
		["/LICENCE.txt", "LICENCE.txt"],
		["/LICENSE.md#mit", "LICENSE.md"],
	])("takes %s as a link to a license file", (url, path) => {
		expect(found(url)).toEqual([path]);
	});

	it.each([
		"https://example.com/LICENSE",
		"//example.com/LICENSE",
		"/docs/LICENSE",
		"/",
		"mailto:me@example.com",
		"#license",
		"docs/LICENSE",
		"src/license.ts",
		"licenses.json",
		"README.md",
		"",
	])("does not take %j for one", (url) => {
		expect(found(url)).toEqual([]);
	});

	it("names each file once, in the order of the links", () => {
		expect(found("LICENSE", "COPYING", "./LICENSE#a", "LICENSE")).toEqual([
			"LICENSE",
			"COPYING",
		]);
	});

	it("reads a path from the root as GitHub renders it, from the repository root", () => {
		expect(found("/LICENSE", "LICENSE", "./LICENSE")).toEqual(["LICENSE"]);
	});
});
