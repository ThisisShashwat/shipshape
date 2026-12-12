// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import { runCheck } from "../playable-facts.ts";
import { failed } from "../test-facts.ts";
import { desktopChecks } from "./desktop.ts";
import { noReleases, release } from "./test-releases.ts";

const run = (
	playableUrl: string,
	more: Partial<Facts>,
	id = "DESK-BUILD",
): Outcome => runCheck(desktopChecks, id, playableUrl, ["desktop-app"], more);

const releasesPage = "https://github.com/o/r/releases";

describe("DESK-BUILD", () => {
	it("steps aside when there is no web link", () => {
		expect(run("", release()).kind).toBe("notApplicable");
	});

	it.each([
		["a Windows installer", ["app-setup.exe"], "Windows"],
		["a macOS disk image", ["app.dmg"], "macOS"],
		["a Linux AppImage", ["app.AppImage"], "Linux"],
		["a Windows .msi", ["app.msi"], "Windows"],
		["an archive that names its system", ["app-linux-x64.tar.gz"], "Linux"],
	])("is met for %s", (_name, files, platform) => {
		const outcome = run(
			releasesPage,
			release(...files.map((name): [string] => [name])),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(platform),
		});
	});

	it("names every platform it found, once", () => {
		const outcome = run(
			releasesPage,
			release(["a.exe"], ["b.msi"], ["c.dmg"], ["d.deb"]),
		);
		expect(outcome).toMatchObject({
			summary: expect.stringContaining("Windows, macOS, Linux"),
		});
	});

	it("is borderline for a built file that does not say which system it is for", () => {
		expect(run(releasesPage, release(["app.zip"]))).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("nothing says which system"),
		});
	});

	it("is not met for source archives, a missing release, and files that are not desktop builds", () => {
		expect(run(releasesPage, release(["app-source.zip"]))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no build for Windows, macOS or Linux"),
		});
		expect(run(releasesPage, release())).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("automatic source code archives"),
		});
		expect(run(releasesPage, release(["app.apk"]))).toMatchObject({
			kind: "notMet",
		});
		expect(run(releasesPage, noReleases)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no release to download"),
		});
	});

	it("reads the release the link shows, not another one", () => {
		const outcome = run(
			"https://github.com/o/r/releases/tag/v1.0",
			release(["app.exe"]),
		);
		expect(outcome.kind).toBe("met");
		expect(
			run("https://github.com/o/r/releases/tag/v9", release(["app.exe"])).kind,
		).toBe("notMet");
	});

	it("is met, by the shape of the link, for the stores and package pages of desktop apps", () => {
		for (const address of [
			"https://apps.microsoft.com/detail/9nblggh4nns1",
			"https://formulae.brew.sh/cask/firefox",
			"https://flathub.org/apps/org.gimp.GIMP",
			"https://snapcraft.io/spotify",
			"https://packages.debian.org/bookworm/curl",
		]) {
			expect(run(address, noReleases), address).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("desktop app is published"),
			});
		}
	});

	it("needs a person when the releases could not be read", () => {
		expect(
			run(releasesPage, { releases: failed({ reason: "rate-limited" }) }),
		).toMatchObject({
			kind: "unavailable",
			why: { reason: "rate-limited" },
		});
	});

	it("always gives evidence", () => {
		for (const more of [
			release(["a.exe"]),
			release(["a.zip"]),
			release(),
			noReleases,
		]) {
			const outcome = run(releasesPage, more);
			expect("evidence" in outcome && outcome.evidence.length).toBeGreaterThan(
				0,
			);
		}
	});
});
