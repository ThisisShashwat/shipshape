// Synthetic: the facts of each case are made by hand. The shapes follow the READMEs of 35 recent public repositories for HACS
// (31 are met), written in my own words.
import { describe, expect, it } from "vitest";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import { runCheck } from "../playable-facts.ts";
import { read, readmeOf, treeOf } from "../test-facts.ts";
import { selfHostedChecks } from "./selfhosted.ts";

const run = (more: Partial<Facts> = {}): Outcome =>
	runCheck(
		selfHostedChecks,
		"SELF-INSTALL-OR-DEMO",
		"https://github.com/o/r",
		["self-hosted"],
		more,
	);

const integrationTree = read(
	treeOf(
		"hacs.json",
		"custom_components/heater/manifest.json",
		"custom_components/heater/__init__.py",
	),
);
const cardTree = read(treeOf("hacs.json", "dist/heater-card.js"));
const link = (name: string) =>
	`[![Open your Home Assistant](https://my.home-assistant.io/badges/${name}.svg)](https://my.home-assistant.io/redirect/${name}/?owner=o&repository=r&category=integration)`;
const steps =
	"1. Open HACS, three dots, Custom repositories.\n2. Add the address of this repository as an Integration.\n3. Download it and restart Home Assistant.\n";

describe("SELF-INSTALL-OR-DEMO, an integration or a card for HACS", () => {
	it("is met by the one-click link, whichever of its two names the README carries, with no tree needed", () => {
		for (const name of ["hacs_repository", "marketplace_repository"]) {
			expect(
				run({ readme: readmeOf(`# Heater\n\n${link(name)}\n`) }),
			).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("through HACS"),
				evidence: [
					{
						label: "Install in Home Assistant",
						value:
							"the link that adds the repository in HACS (the Marketplace) with one click",
					},
					{},
					{},
				],
			});
		}
	});

	it("is met by the steps under a set-up heading when the README names HACS", () => {
		expect(
			run({
				tree: integrationTree,
				readme: readmeOf(`# Heater\n\n## Installation\n\n${steps}`),
			}),
		).toMatchObject({
			kind: "met",
			evidence: [
				{
					label: "Install in Home Assistant",
					value: expect.stringContaining('the 3 steps under "Installation"'),
				},
				{},
				{},
			],
		});
	});

	it("is met when the README says Marketplace only, the name Home Assistant gave the store in 2026.11", () => {
		const marketplace =
			"1. Open Settings, Marketplace.\n2. Choose Add from link and paste the address of this repository.\n3. Download it and reload the browser.\n";
		expect(
			run({
				tree: cardTree,
				readme: readmeOf(`# Card\n\n## Installation\n\n${marketplace}`),
			}).kind,
		).toBe("met");
	});

	it("is met by steps under a heading that names the store in another language", () => {
		const polish =
			"1. HACS, trzy kropki, Niestandardowe repozytoria, adres tego repo.\n2. Zainstaluj i zrestartuj Home Assistant.\n3. Dodaj integrację w ustawieniach.\n";
		expect(
			run({
				tree: integrationTree,
				readme: readmeOf(`# Rytm\n\n## Instalacja (HACS)\n\n${polish}`),
			}),
		).toMatchObject({
			kind: "met",
			evidence: [
				{ value: expect.stringContaining('under "Instalacja (HACS)"') },
				{},
				{},
			],
		});
	});

	it("reads an integration with no hacs.json too", () => {
		expect(
			run({
				tree: read(treeOf("custom_components/heater/manifest.json")),
				readme: readmeOf(`# Heater\n\n## Installation\n\n${steps}`),
			}).kind,
		).toBe("met");
	});

	it("does not count steps that never name the store: copying a folder by hand is not the one-click install", () => {
		const manual =
			"1. Download the zip of the latest release.\n2. Copy custom_components/heater into your config folder.\n3. Restart Home Assistant.\n";
		expect(
			run({
				tree: integrationTree,
				readme: readmeOf(`# Heater\n\n## Installation\n\n${manual}`),
			}).kind,
		).toBe("notMet");
	});

	it("does not count the steps of a project that is not a repository for HACS", () => {
		expect(
			run({
				tree: read(treeOf("server.go", "Dockerfile")),
				readme: readmeOf(`# Tool\n\n## Installation\n\n${steps}`),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.not.stringContaining("HACS"),
			evidence: [{ label: "One-command install", value: "none" }, {}, {}],
		});
	});

	it("does not count a set-up section of one step, or one with no steps, and tells a maker what to add", () => {
		for (const body of [
			"1. Open HACS.\n",
			"Add it in HACS and download it.\n",
		]) {
			expect(
				run({
					tree: integrationTree,
					readme: readmeOf(`# Heater\n\n## Installation\n\n${body}`),
				}),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(
					"my.home-assistant.io/create-link/?redirect=hacs_repository",
				),
			});
		}
	});

	it("does not count steps that ask to clone the repository first", () => {
		const clone =
			"1. Clone it in HACS's folder:\n\n```sh\ngit clone https://github.com/o/r\n```\n\n2. Copy the folder to the config.\n3. Restart.\n";
		expect(
			run({
				tree: integrationTree,
				readme: readmeOf(`# Heater\n\n## Installation\n\n${clone}`),
			}),
		).toMatchObject({
			kind: "notMet",
			evidence: [
				{},
				{ label: "Clone first", value: "the README starts with git clone" },
				{},
			],
		});
	});

	it("does not count a link to another My Home Assistant page", () => {
		expect(
			run({
				readme: readmeOf(
					"# Heater\n\n[Add it](https://my.home-assistant.io/redirect/config_flow_start/?domain=heater)\n",
				),
			}).kind,
		).toBe("notMet");
	});

	it("shows an ordinary one-command install as before, ahead of the store", () => {
		expect(
			run({
				tree: integrationTree,
				readme: readmeOf(
					`# Heater\n\n\`\`\`sh\npipx install heater-tool\n\`\`\`\n\n## Installation\n\n${steps}`,
				),
			}),
		).toMatchObject({
			evidence: [
				{ label: "One-command install", value: "pipx install heater-tool" },
				{},
				{},
			],
		});
	});
});
