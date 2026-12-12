import { describe, expect, it } from "vitest";
import { type AssetInfo, assetInfo } from "./assets.ts";

describe("assetInfo", () => {
	it.each<[string, AssetInfo]>([
		["game-setup.exe", { kind: "executable", platform: "windows" }],
		["Game Installer.MSI", { kind: "installer", platform: "windows" }],
		["Game.dmg", { kind: "installer", platform: "macos" }],
		["Game.pkg", { kind: "installer", platform: "macos" }],
		["Game.AppImage", { kind: "executable", platform: "linux" }],
		["game_1.0_amd64.deb", { kind: "installer", platform: "linux" }],
		["game-1.0.x86_64.rpm", { kind: "installer", platform: "linux" }],
		["app-release.apk", { kind: "mobile-package", platform: "android" }],
		["app.aab", { kind: "mobile-package", platform: "android" }],
		["App.ipa", { kind: "mobile-package", platform: "ios" }],
		["os.iso", { kind: "disk-image" }],
		["pokemon.gbc", { kind: "rom" }],
		["game.gba", { kind: "rom" }],
		["firmware.uf2", { kind: "firmware" }],
		["game-windows.zip", { kind: "archive", platform: "windows" }],
		["game-win64.zip", { kind: "archive", platform: "windows" }],
		["game-macos.tar.gz", { kind: "archive", platform: "macos" }],
		["game-osx.zip", { kind: "archive", platform: "macos" }],
		["game-linux-x64.tar.gz", { kind: "archive", platform: "linux" }],
		["source.zip", { kind: "archive" }],
		["mytool-linux-amd64", { kind: "executable", platform: "linux" }],
		["mytool-v1.2.3-darwin-arm64", { kind: "executable", platform: "macos" }],
		["checksums.txt", { kind: "other" }],
		["game.exe.sha256", { kind: "other" }],
		["notes.md", { kind: "other" }],
		["something", { kind: "other" }],
		["", { kind: "other" }],
	])("reads %j as %j", (name, expected) => {
		expect(assetInfo(name)).toEqual(expected);
	});

	it("does not take a word inside another word for a platform", () => {
		expect(assetInfo("winter-theme.zip")).toEqual({ kind: "archive" });
		expect(assetInfo("macaroni.zip")).toEqual({ kind: "archive" });
	});
});
