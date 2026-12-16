import { describe, expect, it } from "vitest";
import { isHandInstall } from "./readme-install.ts";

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
