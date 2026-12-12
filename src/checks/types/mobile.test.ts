// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import { probeOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf } from "../test-facts.ts";
import { mobileChecks } from "./mobile.ts";
import { noReleases, release } from "./test-releases.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
): Outcome => runCheck(mobileChecks, id, playableUrl, ["mobile-app"], more);

const labels = (id: string) => ruleById.get(id)?.question?.evidence ?? [];

const value = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

function asked(id: string, outcome: Outcome) {
	expect(outcome.kind, JSON.stringify(outcome)).toBe("needsPerson");
	if (outcome.kind !== "needsPerson") throw new Error("expected a question");
	expect(outcome.evidence.map((item) => item.label)).toEqual(labels(id));
	return outcome;
}

const releasesPage = "https://github.com/o/r/releases";
const ok = { playable: read(probeOf({ status: 200 })) };

describe("MOB-DEMO-FORM", () => {
	const form = (url: string, more: Partial<Facts> = {}) =>
		run("MOB-DEMO-FORM", url, more);

	it("steps aside when there is no web link", () => {
		expect(form("").kind).toBe("notApplicable");
	});

	it.each([
		[
			"a Play Store listing",
			"https://play.google.com/store/apps/details?id=com.example.app",
			"store",
			"play-store",
		],
		[
			"an App Store listing",
			"https://apps.apple.com/us/app/some-app/id1234567890",
			"store",
			"app-store",
		],
		[
			"a TestFlight link",
			"https://testflight.apple.com/join/AbCd1234",
			"test release",
			"testflight",
		],
		[
			"a Play test link",
			"https://play.google.com/apps/testing/com.example.app",
			"test release",
			"play-testing",
		],
	])(
		"asks whether %s is live, naming the tier, the shape and the status",
		(_name, url, tier, service) => {
			const outcome = asked("MOB-DEMO-FORM", form(url, ok));
			expect(value(outcome, "The tier")).toContain(tier);
			expect(value(outcome, "The URL shape")).toContain(service);
			expect(value(outcome, "The HTTP status (CLI)")).toBe("status 200");
		},
	);

	it("says when the status could not be read, in a browser or after a failure", () => {
		const browser = asked(
			"MOB-DEMO-FORM",
			form("https://testflight.apple.com/join/AbCd1234", {
				playable: read({ readable: false, why: { reason: "browser-cors" } }),
			}),
		);
		expect(value(browser, "The HTTP status (CLI)")).toContain(
			"this browser cannot see",
		);
		const down = asked(
			"MOB-DEMO-FORM",
			form("https://testflight.apple.com/join/AbCd1234", {
				playable: failed({ reason: "timeout" }),
			}),
		);
		expect(value(down, "The HTTP status (CLI)")).toContain("not read");
	});

	it("is met for a release with a built APK or IPA, and points at the install steps", () => {
		for (const file of ["app.apk", "app.ipa"]) {
			expect(form(releasesPage, release([file]))).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("MOB-SIDELOAD-STEPS"),
			});
		}
	});

	it("is not met for a release with no APK or IPA, and says what it holds", () => {
		const outcome = form(
			releasesPage,
			release(["notes.txt"], ["app-source.zip"]),
		);
		expect(outcome).toMatchObject({ kind: "notMet" });
		expect(value(outcome, "The tier")).toContain("has no APK or IPA");
		expect(form(releasesPage, noReleases)).toMatchObject({ kind: "notMet" });
		expect(value(form(releasesPage, noReleases), "The tier")).toContain(
			"no release",
		);
	});

	it("is borderline for a video, the last resort", () => {
		expect(form("https://www.youtube.com/watch?v=abc123")).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("MOB-VIDEO-LAST-RESORT"),
		});
	});

	it("is not met for a link that is none of the forms, and says what it is", () => {
		for (const url of ["https://o.github.io/r/", "https://github.com/o/r"]) {
			expect(form(url)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("not an accepted form"),
			});
		}
	});

	it("needs a person when the releases could not be read", () => {
		expect(
			form(releasesPage, { releases: failed({ reason: "rate-limited" }) }).kind,
		).toBe("unavailable");
	});
});

describe("MOB-SIDELOAD-STEPS", () => {
	const steps = (url: string, more: Partial<Facts> = {}) =>
		run("MOB-SIDELOAD-STEPS", url, more);

	it("is met when the README has words about installing the file", () => {
		const outcome = steps(releasesPage, {
			...release(["app.apk"]),
			readme: readmeOf(
				"# App\n\nAllow unknown sources, then sideload the APK.\n",
			),
		});
		expect(outcome).toMatchObject({ kind: "met" });
		expect(value(outcome, "Sideloading words in the README")).toContain(
			"unknown sources",
		);
	});

	it("is met for adb, AltStore and Xcode", () => {
		for (const [file, words] of [
			["app.apk", "Use adb install app.apk."],
			["app.ipa", "Install it with AltStore."],
			["app.ipa", "Open the project in Xcode and run it."],
		]) {
			const outcome = steps(releasesPage, {
				...release([file ?? ""]),
				readme: readmeOf(`# App\n\n${words}\n`),
			});
			expect(outcome.kind, words).toBe("met");
		}
	});

	it("is not met when the README says nothing, or there is none", () => {
		const silent = steps(releasesPage, {
			...release(["app.apk"]),
			readme: readmeOf("# App\n\nA mobile app.\n"),
		});
		expect(silent).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("does not say how to install"),
		});
		const missing = steps(releasesPage, {
			...release(["app.apk"]),
			readme: failed({ reason: "not-found" }),
		});
		expect(missing.kind).toBe("notMet");
		expect(value(missing, "Sideloading words in the README")).toBe(
			"the repository has no README",
		);
	});

	it("steps aside when the demo is not an APK or IPA", () => {
		for (const url of [
			"https://play.google.com/store/apps/details?id=com.example.app",
			"https://testflight.apple.com/join/AbCd1234",
			"https://www.youtube.com/watch?v=abc123",
			"https://o.github.io/r/",
		]) {
			expect(steps(url, { readme: readmeOf("# A\n") }).kind, url).toBe(
				"notApplicable",
			);
		}
		expect(
			steps(releasesPage, {
				...release(["notes.txt"]),
				readme: readmeOf("# A\n"),
			}).kind,
		).toBe("notApplicable");
	});

	it("needs a person when the releases could not be read", () => {
		expect(
			steps(releasesPage, { releases: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
	});
});

describe("MOB-VIDEO-LAST-RESORT", () => {
	const video = (url: string, more: Partial<Facts> = {}) =>
		run("MOB-VIDEO-LAST-RESORT", url, more);

	it("asks the question for a video, with the host check and the link to open", () => {
		const outcome = asked(
			"MOB-VIDEO-LAST-RESORT",
			video("https://www.youtube.com/watch?v=abc123"),
		);
		expect(value(outcome, "The host check")).toContain(
			"a host the guidelines name",
		);
		expect(outcome.evidence[1]?.url).toBe(
			"https://www.youtube.com/watch?v=abc123",
		);
	});

	it("says when the video file is in a format some devices cannot play", () => {
		const outcome = asked(
			"MOB-VIDEO-LAST-RESORT",
			video("https://example.com/demo.avi"),
		);
		expect(value(outcome, "The host check")).toContain(".avi");
	});

	it("steps aside when the demo is not a video", () => {
		for (const url of [
			"https://o.github.io/r/",
			"https://testflight.apple.com/join/AbCd1234",
			"",
		]) {
			expect(video(url).kind, url).toBe("notApplicable");
		}
	});
});
