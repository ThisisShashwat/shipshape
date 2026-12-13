// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Standing } from "../../model/standing.ts";
import { probeOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf, repoFacts } from "../test-facts.ts";
import { extensionChecks } from "./extensions.ts";
import {
	registryMissing,
	registryOf,
	registryUnread,
} from "./test-registry.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
): Outcome =>
	runCheck(extensionChecks, id, playableUrl, ["browser-extension"], {
		repo: read(repoFacts()),
		...more,
	});

const releasesPage = "https://github.com/o/r/releases";
const firefox = "https://addons.mozilla.org/en-US/firefox/addon/tool/";
const chrome =
	"https://chromewebstore.google.com/detail/tool/ddkjiahejlhfcafbddmgiahcphecmpfh";

const questionLabels = (id: string) =>
	ruleById.get(id)?.question?.evidence ?? [];
const labelsOf = (outcome: Outcome) =>
	"evidence" in outcome ? outcome.evidence.map((item) => item.label) : [];

const firefoxAnswer = (more: object = {}) =>
	registryOf({
		service: "firefox-addons",
		name: "tool",
		listing: "public",
		disabled: false,
		...more,
	});

describe("EXT-STORE", () => {
	it("steps aside when there is no web link, and for a release (EXT-PENDING judges it)", () => {
		expect(run("EXT-STORE", "").kind).toBe("notApplicable");
		expect(run("EXT-STORE", releasesPage)).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("EXT-PENDING"),
		});
	});

	it.each([
		["https://o.github.io/r/", "a web page on o.github.io"],
		["https://github.com/o/r", "a repository page"],
		["https://modrinth.com/mod/tool", "a modrinth listing"],
	])("is not met for %s", (link, described) => {
		expect(run("EXT-STORE", link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(described),
		});
	});

	describe("on Firefox Add-ons", () => {
		it("is met for a public add-on that is not disabled, with the four pieces of evidence", () => {
			const outcome = run("EXT-STORE", firefox, firefoxAnswer());
			expect(outcome).toMatchObject({ kind: "met" });
			// A decision from the add-ons API has the first four pieces; the fifth is the Chrome Web Store's own answer.
			expect(labelsOf(outcome)).toEqual(
				questionLabels("EXT-STORE").slice(0, 4),
			);
			expect(outcome).toMatchObject({
				evidence: [
					{ value: "Firefox Add-ons" },
					{ value: "add-on slug tool" },
					{ value: "public" },
					{ value: "the add-ons API answered 200" },
				],
			});
		});

		it("is not met for a disabled add-on and for one with another status", () => {
			expect(
				run("EXT-STORE", firefox, firefoxAnswer({ disabled: true })),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("disabled"),
			});
			expect(
				run("EXT-STORE", firefox, firefoxAnswer({ listing: "nominated" })),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("nominated"),
			});
		});

		it("is not met when the add-on is not there (404)", () => {
			expect(run("EXT-STORE", firefox, registryMissing())).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no add-on named tool"),
			});
		});

		it.each([401, 403])(
			"is not met, as not public, when the store asks for a sign-in (%s)",
			(status) => {
				const outcome = run(
					"EXT-STORE",
					firefox,
					registryMissing({ status, service: "firefox-addons" }),
				);
				expect(outcome).toMatchObject({
					kind: "notMet",
					summary: expect.stringContaining("not public"),
				});
				expect(outcome).toMatchObject({
					evidence: [
						{},
						{},
						{ value: expect.stringContaining("not public") },
						{},
					],
				});
			},
		);

		it("is unavailable when the store's API could not be read (a browser's refusal)", () => {
			expect(
				run("EXT-STORE", firefox, registryUnread({ reason: "browser-cors" })),
			).toMatchObject({ kind: "unavailable", why: { reason: "browser-cors" } });
		});
	});

	describe("on the Chrome Web Store", () => {
		it("asks whether the listing is live, with the evidence of its question in order", () => {
			const outcome = run("EXT-STORE", chrome, {
				playable: read(probeOf({ status: 200 })),
			});
			expect(outcome).toMatchObject({
				kind: "needsPerson",
				summary: expect.stringContaining("Chrome Web Store"),
			});
			expect(labelsOf(outcome)).toEqual(questionLabels("EXT-STORE"));
			expect(outcome).toMatchObject({
				evidence: [
					{ value: "the Chrome Web Store", url: chrome },
					{ value: "a valid extension id" },
					{ value: "not applicable (not a Firefox listing)" },
					{ value: "status 200" },
					{
						value: "not asked: shipshape has no way to read this kind of link",
					},
				],
			});
		});

		it("says when the status could not be read", () => {
			const outcome = run("EXT-STORE", chrome, {
				playable: failed({ reason: "browser-cors" }),
			});
			expect(outcome).toMatchObject({
				kind: "needsPerson",
				evidence: [
					{},
					{},
					{},
					{ value: expect.stringContaining("not read") },
					{},
				],
			});
		});

		it("is not met when the id is not 32 letters from a to p", () => {
			expect(
				run(
					"EXT-STORE",
					"https://chromewebstore.google.com/detail/tool/not-an-id",
				),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no valid extension id"),
			});
		});
	});

	it("asks about a store the guidelines do not name (Edge), and says so", () => {
		const outcome = run(
			"EXT-STORE",
			"https://microsoftedge.microsoft.com/addons/detail/tool/ddkjiahejlhfcafbddmgiahcphecmpfh",
		);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("Microsoft Edge Add-ons"),
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("EXT-STORE"));
	});
});

describe("EXT-PENDING", () => {
	const readme = (markdown: string) => ({ readme: readmeOf(markdown) });

	it("steps aside unless the Playable URL is a release", () => {
		expect(run("EXT-PENDING", "").kind).toBe("notApplicable");
		expect(run("EXT-PENDING", firefox).kind).toBe("notApplicable");
		expect(run("EXT-PENDING", "https://o.github.io/r/").kind).toBe(
			"notApplicable",
		);
	});

	it("asks, with load steps and proof words found, in the order of its question", () => {
		const outcome = run(
			"EXT-PENDING",
			releasesPage,
			readme(
				"# Tool\n\nSubmitted to the Chrome Web Store, now in review.\n\n## Install\n\nOpen chrome://extensions, turn on Developer mode and choose Load unpacked.\n",
			),
		);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("really in a store's review"),
			evidence: [
				{
					label: "Proof words or images found",
					value: expect.stringContaining("submitted to the chrome web store"),
				},
				{
					label: "Load steps found",
					value: expect.stringContaining("load unpacked"),
				},
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("EXT-PENDING"));
	});

	it("asks, and says there is no proof, with load steps and nothing else", () => {
		expect(
			run(
				"EXT-PENDING",
				releasesPage,
				readme(
					"# Tool\n\nTo try it, choose Load unpacked on about:debugging.\n",
				),
			),
		).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("shows no proof"),
			evidence: [
				{ value: "none" },
				{ value: expect.stringContaining("load unpacked") },
			],
		});
	});

	it("counts a picture named like a store dashboard as proof, and not a badge or an ordinary screenshot", () => {
		const outcome = run(
			"EXT-PENDING",
			releasesPage,
			readme(
				"# Tool\n\nLoad unpacked in developer mode.\n\n![store dashboard](docs/store-dashboard.png)\n\n![popup](docs/popup.png)\n\n![build](https://img.shields.io/badge/build-passing-green)\n",
			),
		);
		expect(outcome).toMatchObject({
			evidence: [
				{ value: "picture docs/store-dashboard.png" },
				{ value: expect.stringContaining("developer mode") },
			],
		});
	});

	it("is not met when the README does not say how to load the extension, whatever the proof", () => {
		expect(
			run(
				"EXT-PENDING",
				releasesPage,
				readme("# Tool\n\nSubmitted for review last week.\n"),
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("how to load it"),
			evidence: [{ value: "submitted for review" }, { value: "none" }],
		});
	});

	it("steps aside for a missing README and is unavailable for one that could not be read", () => {
		expect(
			run("EXT-PENDING", releasesPage, {
				readme: failed({ reason: "not-found" }),
			}).kind,
		).toBe("notApplicable");
		expect(
			run("EXT-PENDING", releasesPage, {
				readme: failed({ reason: "timeout" }),
			}).kind,
		).toBe("unavailable");
	});
});

describe("EXT-STORE-LINKS", () => {
	const readme = (markdown: string) => ({ readme: readmeOf(markdown) });

	it("steps aside while the extension is a release waiting for review, and with no link", () => {
		expect(run("EXT-STORE-LINKS", "").kind).toBe("notApplicable");
		expect(run("EXT-STORE-LINKS", releasesPage).kind).toBe("notApplicable");
	});

	it("is met when the README links a Firefox or Chrome listing", () => {
		expect(
			run(
				"EXT-STORE-LINKS",
				firefox,
				readme(`# Tool\n\n[Get it](${firefox})\n`),
			),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("Firefox Add-ons"),
		});
		expect(
			run("EXT-STORE-LINKS", chrome, readme(`# Tool\n\nInstall: ${chrome}\n`)),
		).toMatchObject({ kind: "met" });
	});

	it("is not met when the README has no store link, even with other links", () => {
		expect(
			run(
				"EXT-STORE-LINKS",
				firefox,
				readme("# Tool\n\nSee [the site](https://example.com).\n"),
			),
		).toMatchObject({
			kind: "notMet",
			evidence: [{ label: "Store links in the README", value: "none" }],
		});
	});

	describe("with the docs folder read", () => {
		const docs = (files: Record<string, string>): Pick<Facts, "docs"> => ({
			docs: read(
				Object.fromEntries(
					Object.entries(files).map(([path, text]) => [
						path,
						{ ok: true as const, text, truncated: false },
					]),
				),
			),
		});
		const bare = readme("# Tool\n\nSee [the site](https://example.com).\n");

		it("is met by a store link in a docs file, and says it was not the README", () => {
			const outcome = run("EXT-STORE-LINKS", firefox, {
				...bare,
				...docs({ "docs/install.md": `# Install\n\n[Get it](${firefox})\n` }),
			});
			expect(outcome).toMatchObject({
				kind: "met",
				summary: expect.stringMatching(/^A docs file links the store listing/),
				evidence: [
					{ label: "Store links in the README", value: "none" },
					{
						label: "Store links in the docs files",
						value: `${firefox} (read: docs/install.md)`,
					},
				],
			});
		});

		it("says the README when both have one", () => {
			expect(
				run("EXT-STORE-LINKS", firefox, {
					...readme(`# Tool\n\n[Get it](${firefox})\n`),
					...docs({ "docs/install.md": `[Chrome](${chrome})` }),
				}),
			).toMatchObject({
				kind: "met",
				summary: expect.stringMatching(/^The README links the store listing/),
			});
		});

		it("is not met when neither has one, and shows the docs files read", () => {
			expect(
				run("EXT-STORE-LINKS", firefox, {
					...bare,
					...docs({ "docs/usage.md": "# Usage\n\nClick the icon.\n" }),
				}),
			).toMatchObject({
				kind: "notMet",
				evidence: [
					{ label: "Store links in the README", value: "none" },
					{
						label: "Store links in the docs files",
						value: "none (read: docs/usage.md)",
					},
				],
			});
		});

		it("shows no docs row when no docs file was read", () => {
			for (const more of [docs({}), {}]) {
				expect(
					run("EXT-STORE-LINKS", firefox, { ...bare, ...more }),
				).toMatchObject({
					kind: "notMet",
					evidence: [{ label: "Store links in the README", value: "none" }],
				});
			}
		});

		it("judges by the README alone when the docs files could not be read", () => {
			expect(
				run("EXT-STORE-LINKS", firefox, {
					...bare,
					docs: failed({ reason: "rate-limited" }),
				}),
			).toMatchObject({ kind: "notMet" });
		});

		it("reads the docs folder", () => {
			expect(ruleById.get("EXT-STORE-LINKS")?.needs).toContain("docs");
		});
	});

	it("steps aside for a missing README", () => {
		expect(
			run("EXT-STORE-LINKS", firefox, {
				readme: failed({ reason: "not-found" }),
			}).kind,
		).toBe("notApplicable");
	});
});

describe("EXT-STORE, with what the Chrome Web Store said", () => {
	const standing = (
		state: Standing["state"],
		said: string,
	): Partial<Facts> => ({
		playable: read(probeOf({ status: 200 })),
		standings: [
			{
				link: chrome,
				fact: read<Standing>({
					service: "chrome-web-store",
					link: chrome,
					asked: "https://chromewebstore.google.com/detail/x",
					state,
					said,
				}),
			},
		],
	});

	it("is met for a listing the store shows, saying what it said", () => {
		const outcome = run(
			"EXT-STORE",
			chrome,
			standing("open", "The Chrome Web Store lists Thing"),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				"The extension's listing is live and public: The Chrome Web Store lists Thing.",
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("EXT-STORE"));
	});

	it("is not met for an id the store has no listing for", () => {
		const outcome = run(
			"EXT-STORE",
			chrome,
			standing("missing", "The Chrome Web Store has no listing for this id"),
		);
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no listing for this id"),
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("EXT-STORE"));
	});

	it("asks, saying why, when the store could not be read", () => {
		const outcome = run("EXT-STORE", chrome, {
			playable: read(probeOf({ status: 200 })),
			standings: [
				{
					link: chrome,
					fact: failed({
						reason: "rate-limited",
						service: "the Chrome Web Store",
					}),
				},
			],
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{},
				{},
				{},
				{},
				{
					value: expect.stringContaining(
						"not read (the Chrome Web Store's request limit",
					),
				},
			],
		});
	});
});
