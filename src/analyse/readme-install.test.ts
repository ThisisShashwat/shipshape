import { describe, expect, it } from "vitest";
import { isHandInstall, isStoreInstall } from "./readme-install.ts";

describe("isHandInstall", () => {
	it.each([
		"To use this library, first fetch the library file, drop it into your libraries folder, then open an example.",
		"Download the zip file first, then uncompress it to a folder named Sensor.",
		"Unpack the archive and copy the Sensor folder into the libraries directory.",
		"Clone the repository and paste the folder into the project.",
	])("says to get, unpack and put files: %s", (text) => {
		expect(isHandInstall(text)).toBe(true);
	});

	it.each([
		"Download the latest release from the releases page.",
		"Copy the file, then paste it twice.",
		"Open the Add-On Explorer and install it.",
		"Move fast and put people first.",
		"A small library for plotting.",
	])("says one kind of thing, or none: %s", (text) => {
		expect(isHandInstall(text)).toBe(false);
	});
});

describe("isStoreInstall", () => {
	it.each([
		"Open Settings > Marketplace, search for Heater Card and install it.",
		"HACS > Frontend > Custom repositories > add this repo > install.",
		"Add this repo to your custom repositories. Install the card from the HACS list.",
		"Add it in HACS and download it.",
		"This card can be installed through HACS.",
	])("names the store and an install verb in one sentence: %s", (text) => {
		expect(isStoreInstall(text)).toBe(true);
	});

	it.each([
		"Install HACS first, then restart Home Assistant.",
		"Make sure HACS is installed.",
		"You need HACS installed before this works.",
		"Not yet in the Marketplace: install it by hand.",
		"The card is not available through HACS, so download the zip.",
		"It isn't in HACS yet; install it manually.",
	])(
		"is about the store itself or says the project is not in it: %s",
		(text) => {
			expect(isStoreInstall(text)).toBe(false);
		},
	);

	it.each([
		"This card is HACS compatible.",
		"Open HACS and look at the list.",
		"Download the zip and copy the folder into your config.",
		"Install the dependencies. HACS is a community store.",
		"A small card for Home Assistant.",
	])("lacks the store or the verb in one sentence: %s", (text) => {
		expect(isStoreInstall(text)).toBe(false);
	});
});
