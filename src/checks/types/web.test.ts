// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import { pageOf, probeOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf } from "../test-facts.ts";
import { webChecks } from "./web.ts";

const labels = ruleById.get("WEB-NO-LOGIN")?.question?.evidence ?? [];
const url = "https://app.example.com/";

function run(more: Partial<Facts>, playableUrl = url): Outcome {
	return runCheck(webChecks, "WEB-NO-LOGIN", playableUrl, ["web-app"], more);
}

const value = (outcome: Outcome, label: string) =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

const readable = (more: Partial<Facts> = {}): Partial<Facts> => ({
	playable: read(probeOf({ url })),
	page: read(pageOf({ url })),
	...more,
});

describe("WEB-NO-LOGIN", () => {
	it("steps aside when there is no web link to look at", () => {
		for (const text of ["", "not a link"]) {
			expect(run(readable(), text).kind).toBe("notApplicable");
		}
	});

	it("is met, and says what it could not see, when the page shows no sign-in wall", () => {
		const outcome = run(readable());
		expect(outcome).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("no sign-in wall"),
		});
		expect(value(outcome, "Sign-in markers found")).toBe(
			"none in the page's HTML",
		);
		expect(value(outcome, "Demo credentials found")).toBe("none");
	});

	it("is not met for a password field with no demo details, and says so in the summary", () => {
		const outcome = run(
			readable({ page: read(pageOf({ url, passwordFields: 1 })) }),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no demo login details"),
		});
		expect(value(outcome, "Sign-in markers found")).toBe("a password field");
	});

	it("counts password fields", () => {
		const outcome = run(
			readable({ page: read(pageOf({ url, passwordFields: 2 })) }),
		);
		expect(value(outcome, "Sign-in markers found")).toBe("2 password fields");
	});

	it.each([
		[
			"the README",
			{ readme: readmeOf("# App\n\nUse the demo account: user / pass.\n") },
			"demo account (README)",
		],
		[
			"the README, as a guest",
			{ readme: readmeOf("# App\n\nTry it as a guest.\n") },
			"guest (README)",
		],
	])(
		"is met, asking to confirm the details, when %s gives demo login details",
		(_name, more, found) => {
			const outcome = run(
				readable({ page: read(pageOf({ url, passwordFields: 1 })), ...more }),
			);
			expect(outcome).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("confirm that they work"),
			});
			expect(value(outcome, "Demo credentials found")).toBe(found);
		},
	);

	it("reads the description for demo details too", () => {
		const outcome = runCheck(
			webChecks,
			"WEB-NO-LOGIN",
			url,
			["web-app"],
			readable({
				page: read(pageOf({ url, passwordFields: 1 })),
				submission: {
					codeUrl: "https://github.com/o/r",
					playableUrl: url,
					description:
						"A tracker. Log in with the test account shown on the page.",
				},
			}),
		);
		expect(outcome.kind).toBe("met");
		expect(value(outcome, "Demo credentials found")).toBe(
			"test account (description)",
		);
	});

	it("is not met for a status of 401", () => {
		const outcome = run(
			readable({ playable: read(probeOf({ url, status: 401 })) }),
		);
		expect(outcome).toMatchObject({ kind: "notMet" });
		expect(value(outcome, "Sign-in markers found")).toContain("status 401");
	});

	it("is not met when the app redirects to a sign-in page", () => {
		const outcome = run(
			readable({
				playable: read(
					probeOf({
						url: "https://accounts.google.com/v3/signin/identifier",
						redirects: [
							{ url, status: 302 },
							{ url: "https://app.example.com/login", status: 302 },
						],
					}),
				),
			}),
		);
		expect(outcome.kind).toBe("notMet");
		expect(value(outcome, "Sign-in markers found")).toContain("redirected to");
	});

	it("asks the question when it cannot read the page, as in a browser", () => {
		const outcome = run({
			playable: failed({ reason: "browser-cors" }),
			page: failed({ reason: "browser-cors" }),
		});
		expect(outcome.kind).toBe("needsPerson");
		if (outcome.kind !== "needsPerson") return;
		expect(outcome.evidence.map((item) => item.label)).toEqual(labels);
		expect(value(outcome, "Sign-in markers found")).toContain(
			"could not be read",
		);
	});

	it("shows the demo details it found even when it asks", () => {
		const outcome = run({
			playable: failed({ reason: "browser-cors" }),
			page: failed({ reason: "browser-cors" }),
			readme: readmeOf("# App\n\nDemo login: a@b.c / pw\n"),
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(value(outcome, "Demo credentials found")).toBe(
			"demo login (README)",
		);
	});

	it("asks the question when a bot-protection page answered, and says why", () => {
		const outcome = run(
			readable({
				page: read(pageOf({ url, protection: ["a Cloudflare challenge"] })),
			}),
		);
		expect(outcome.kind).toBe("needsPerson");
		expect(value(outcome, "Sign-in markers found")).toContain("Cloudflare");
	});
});
