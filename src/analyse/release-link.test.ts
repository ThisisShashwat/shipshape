import { describe, expect, it } from "vitest";
import { ownReleaseFile } from "./release-link.ts";

describe("ownReleaseFile", () => {
	it.each([
		[
			"https://github.com/o/r/releases/download/v1.2.0/App-Setup.exe",
			"app-setup.exe",
		],
		["https://github.com/o/r/releases/latest/download/App.dmg", "app.dmg"],
		["http://github.com/o/r/releases/download/v1/App.msi", "app.msi"],
		["https://www.github.com/o/r/releases/download/v1/App.pkg", "app.pkg"],
		[
			"https://github.com/O/R/releases/download/v1/App.AppImage",
			"app.appimage",
		],
		[
			"https://github.com/o/r/releases/download/v1/My%20App%20Setup.exe",
			"my app setup.exe",
		],
		[
			"https://github.com/o/r/releases/download/v1/App.exe?raw=true#top",
			"app.exe",
		],
		["https://github.com/o/r/releases/download/release/v1/App.exe", "app.exe"],
		// Written relative to the README, which GitHub resolves from the top of the repository.
		["../../releases/latest/download/App.exe", "app.exe"],
		["../../releases/download/v1/App.dmg", "app.dmg"],
		["/o/r/releases/latest/download/App.msi", "app.msi"],
	])("%s names %s", (url, file) => {
		expect(ownReleaseFile(url, "o/r")).toBe(file);
	});

	it.each([
		[
			"a release of another repository",
			"https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg.exe",
		],
		[
			"another repository of the same owner",
			"https://github.com/o/other/releases/download/v1/App.exe",
		],
		[
			"a repository whose name starts like this one",
			"https://github.com/o/r2/releases/download/v1/App.exe",
		],
		["the releases page", "https://github.com/o/r/releases"],
		["the latest release page", "https://github.com/o/r/releases/latest"],
		["a release's page", "https://github.com/o/r/releases/tag/v1"],
		["a download with no file", "https://github.com/o/r/releases/download/v1"],
		[
			"a latest download with no file",
			"https://github.com/o/r/releases/latest/download",
		],
		["a file in the source tree", "https://github.com/o/r/blob/main/App.exe"],
		["a raw file", "https://raw.githubusercontent.com/o/r/main/App.exe"],
		[
			"a host that only ends like GitHub",
			"https://notgithub.com/o/r/releases/download/v1/App.exe",
		],
		[
			"a relative link to a file in a folder called releases",
			"releases/download/v1/App.exe",
		],
		[
			"a relative link to another repository's release",
			"/o/other/releases/latest/download/App.exe",
		],
		["an address that is not one", "not a link"],
		["a mail link", "mailto:o@example.com"],
	])("%s gives nothing", (_name, url) => {
		expect(ownReleaseFile(url, "o/r")).toBeUndefined();
	});

	it("keeps a malformed escape as written", () => {
		expect(
			ownReleaseFile(
				"https://github.com/o/r/releases/download/v1/100%.exe",
				"o/r",
			),
		).toBe("100%.exe");
	});
});
