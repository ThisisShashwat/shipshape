import { describe, expect, it } from "vitest";
import { extensionStores } from "../catalogue/registry-services.ts";
import { linksOnServices } from "./link-services.ts";

const firefox = "https://addons.mozilla.org/en-US/firefox/addon/tool/";
const chrome =
	"https://chromewebstore.google.com/detail/tool/ddkjiahejlhfcafbddmgiahcphecmpfh";

describe("linksOnServices", () => {
	it("finds the links on the services and names each", () => {
		expect(
			linksOnServices(
				[firefox, "https://example.com", chrome, "https://github.com/o/r"],
				extensionStores,
			),
		).toEqual([
			{ service: "firefox-addons", label: "Firefox Add-ons", url: firefox },
			{
				service: "chrome-web-store",
				label: "the Chrome Web Store",
				url: chrome,
			},
		]);
	});

	it("counts an address once, with or without a trailing slash", () => {
		expect(
			linksOnServices(
				[firefox, firefox, firefox.replace(/\/$/, "")],
				extensionStores,
			),
		).toHaveLength(1);
	});

	it("finds nothing among links to other places, and for no links", () => {
		expect(
			linksOnServices(
				["https://example.com", "not a link", ""],
				extensionStores,
			),
		).toEqual([]);
		expect(linksOnServices([], extensionStores)).toEqual([]);
	});

	it("ignores a page of the service that is not a listing", () => {
		expect(
			linksOnServices(
				["https://addons.mozilla.org/en-US/firefox/"],
				extensionStores,
			),
		).toEqual([]);
	});
});
