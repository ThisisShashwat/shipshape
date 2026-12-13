// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Standing } from "../../model/standing.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf, repoFacts } from "../test-facts.ts";
import { modChecks } from "./mods.ts";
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
	runCheck(modChecks, id, playableUrl, ["mod-plugin"], {
		repo: read(repoFacts()),
		...more,
	});

const releasesPage = "https://github.com/o/r/releases";
const modrinth = "https://modrinth.com/mod/tool";
const labelsOf = (outcome: Outcome) =>
	"evidence" in outcome ? outcome.evidence.map((item) => item.label) : [];
const questionLabels = (id: string) =>
	ruleById.get(id)?.question?.evidence ?? [];

const project = (listing: string | undefined, more: object = {}) =>
	registryOf({
		service: "modrinth",
		name: "tool",
		projectType: "mod",
		...(listing === undefined ? {} : { listing }),
		...more,
	});

describe("MOD-PUBLISHED", () => {
	it("steps aside when there is no web link, and for a release (MOD-FEE-FALLBACK judges it)", () => {
		expect(run("MOD-PUBLISHED", "").kind).toBe("notApplicable");
		expect(run("MOD-PUBLISHED", releasesPage)).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("MOD-FEE-FALLBACK"),
		});
	});

	it.each([
		["https://o.github.io/r/", "a web page on o.github.io"],
		["https://github.com/o/r", "a repository page"],
		["https://www.npmjs.com/package/tool", "a package page"],
	])("is not met for %s", (link, described) => {
		expect(run("MOD-PUBLISHED", link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(described),
		});
	});

	describe("on Modrinth", () => {
		it("is met for an approved project, with the evidence of its question in order", () => {
			const outcome = run("MOD-PUBLISHED", modrinth, project("approved"));
			expect(outcome).toMatchObject({
				kind: "met",
				evidence: [{ value: "Modrinth" }, { value: "approved (a mod)" }],
			});
			expect(labelsOf(outcome)).toEqual(
				questionLabels("MOD-PUBLISHED").slice(0, 2),
			);
		});

		it.each([
			"draft",
			"processing",
			"rejected",
			"withheld",
			"scheduled",
			"private",
		])("is not met for a project that is %s", (status) => {
			expect(run("MOD-PUBLISHED", modrinth, project(status))).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(`status is ${status}`),
			});
		});

		it.each(["archived", "unlisted", "unknown"])(
			"asks a person about a project that is %s",
			(status) => {
				const outcome = run("MOD-PUBLISHED", modrinth, project(status));
				expect(outcome).toMatchObject({
					kind: "needsPerson",
					summary: expect.stringContaining(status),
				});
				expect(labelsOf(outcome)).toEqual(
					questionLabels("MOD-PUBLISHED").slice(0, 2),
				);
			},
		);

		it("is not met when the project is not there (404)", () => {
			expect(run("MOD-PUBLISHED", modrinth, registryMissing())).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no public project named tool"),
			});
		});

		it("is unavailable when Modrinth could not be read (a browser's refusal)", () => {
			expect(
				run(
					"MOD-PUBLISHED",
					modrinth,
					registryUnread({ reason: "browser-cors" }),
				),
			).toMatchObject({ kind: "unavailable", why: { reason: "browser-cors" } });
		});
	});

	it.each([
		["https://www.curseforge.com/minecraft/mc-mods/jei", "CurseForge"],
		[
			"https://steamcommunity.com/sharedfiles/filedetails/?id=123456789",
			"the Steam Workshop",
		],
		[
			"https://marketplace.visualstudio.com/items?itemName=ms-python.python",
			"the VS Code Marketplace",
		],
		["https://open-vsx.org/extension/redhat/java", "Open VSX"],
		["https://thunderstore.io/c/valheim/p/someone/thing/", "Thunderstore"],
	])("asks about a listing on another mod host: %s", (link, label) => {
		const outcome = run("MOD-PUBLISHED", link);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{ label: "Host matched", value: label, url: link },
				{ value: expect.stringContaining("not Modrinth") },
				{ value: "not asked: shipshape has no way to read this kind of link" },
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("MOD-PUBLISHED"));
	});
});

describe("MOD-FEE-FALLBACK", () => {
	const readme = (markdown: string) => ({ readme: readmeOf(markdown) });

	it("steps aside unless the Playable URL is a release", () => {
		expect(run("MOD-FEE-FALLBACK", "").kind).toBe("notApplicable");
		expect(run("MOD-FEE-FALLBACK", modrinth).kind).toBe("notApplicable");
	});

	it("asks, showing the load steps it found", () => {
		const outcome = run(
			"MOD-FEE-FALLBACK",
			releasesPage,
			readme(
				"# Tool\n\n## Install\n\nDrop the jar into your mods folder, then start the game.\n",
			),
		);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{
					label: "Load steps found",
					value: expect.stringContaining("mods folder"),
				},
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("MOD-FEE-FALLBACK"));
	});

	it("asks, and says there are no steps, when the README shows none", () => {
		expect(
			run(
				"MOD-FEE-FALLBACK",
				releasesPage,
				readme("# Tool\n\nA useful mod.\n"),
			),
		).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("shows no steps"),
			evidence: [{ value: "none" }],
		});
	});

	it("steps aside for a missing README and is unavailable for one that could not be read", () => {
		expect(
			run("MOD-FEE-FALLBACK", releasesPage, {
				readme: failed({ reason: "not-found" }),
			}).kind,
		).toBe("notApplicable");
		expect(
			run("MOD-FEE-FALLBACK", releasesPage, {
				readme: failed({ reason: "timeout" }),
			}).kind,
		).toBe("unavailable");
	});
});

describe("MOD-PUBLISHED, with what the Steam Workshop said", () => {
	const item =
		"https://steamcommunity.com/sharedfiles/filedetails/?id=123456789";
	const standing = (
		state: Standing["state"],
		said: string,
	): Partial<Facts> => ({
		standings: [
			{
				link: item,
				fact: read<Standing>({
					service: "steam-workshop",
					link: item,
					asked: item,
					state,
					said,
				}),
			},
		],
	});

	it("is met for an item the Workshop shows, saying what it said", () => {
		const outcome = run(
			"MOD-PUBLISHED",
			item,
			standing("open", "The Steam Workshop shows Thing"),
		);
		expect(outcome).toMatchObject({
			kind: "met",
			summary:
				"The mod or plugin is published on the Steam Workshop: The Steam Workshop shows Thing.",
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("MOD-PUBLISHED"));
	});

	it("is not met for an id with no item", () => {
		expect(
			run(
				"MOD-PUBLISHED",
				item,
				standing(
					"missing",
					"The Steam Workshop answered 500 with no item's page",
				),
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("answered 500"),
		});
	});

	it("asks, saying why, when Steam refused", () => {
		const outcome = run("MOD-PUBLISHED", item, {
			standings: [
				{
					link: item,
					fact: failed({
						reason: "rate-limited",
						service: "the Steam Workshop",
					}),
				},
			],
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{},
				{},
				{
					value: expect.stringContaining(
						"not read (the Steam Workshop's request limit",
					),
				},
			],
		});
	});
});
