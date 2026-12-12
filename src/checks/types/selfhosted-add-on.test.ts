// Synthetic: the facts of each case are made by hand.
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

const addOnTree = read(
	treeOf("repository.yaml", "phonon/config.yaml", "phonon/Dockerfile"),
);
const oneClick =
	"[![Add the repository](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fo%2Fr)";
const steps =
	"1. Go to Settings, Add-ons, Add-on Store.\n2. Open the menu, Repositories.\n3. Add the address of this repository.\n4. Install it and start it.\n";

describe("SELF-INSTALL-OR-DEMO, a Home Assistant add-on", () => {
	it("is met by the one-click link of the documentation, with no tree needed", () => {
		expect(
			run({ readme: readmeOf(`# Add-on\n\n${oneClick}\n`) }),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("add-on store"),
			evidence: [
				{
					label: "Install in Home Assistant",
					value:
						"the link that adds the repository in Home Assistant with one click",
				},
				{},
				{},
			],
		});
	});

	it("is met by the steps under a set-up heading in a repository of add-ons", () => {
		expect(
			run({
				tree: addOnTree,
				readme: readmeOf(`# Add-on\n\n## Installation\n\n${steps}`),
			}),
		).toMatchObject({
			kind: "met",
			evidence: [
				{
					label: "Install in Home Assistant",
					value: expect.stringContaining('the 4 steps under "Installation"'),
				},
				{},
				{},
			],
		});
	});

	it("counts bullet steps as well", () => {
		const bullets = steps.replace(/^\d\. /gm, "- ");
		expect(
			run({
				tree: addOnTree,
				readme: readmeOf(`# Add-on\n\n## Install\n\n${bullets}`),
			}).kind,
		).toBe("met");
	});

	it("does not count bullets under a heading about requirements: they say what to have, not what to do", () => {
		const requirements =
			"- Home Assistant 2024.1 or newer\n- An MQTT broker\n- A supported device\n";
		expect(
			run({
				tree: addOnTree,
				readme: readmeOf(`# Add-on\n\n## Requirements\n\n${requirements}`),
			}).kind,
		).toBe("notMet");
	});

	it("does not count the steps of a project that is not a repository of add-ons", () => {
		expect(
			run({
				tree: read(treeOf("server.go", "Dockerfile")),
				readme: readmeOf(`# Tool\n\n## Installation\n\n${steps}`),
			}),
		).toMatchObject({
			kind: "notMet",
			evidence: [{ label: "One-command install", value: "none" }, {}, {}],
		});
	});

	it("does not count a set-up section of one step, or one with no steps", () => {
		for (const body of ["1. Install it.\n", "Install it from the store.\n"]) {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf(`# Add-on\n\n## Installation\n\n${body}`),
				}).kind,
			).toBe("notMet");
		}
	});

	it("does not count steps that ask to clone the repository first", () => {
		const clone =
			"1. Clone it:\n\n```sh\ngit clone https://github.com/o/r\n```\n\n2. Copy the folder to the add-ons share.\n3. Reload the store.\n";
		expect(
			run({
				tree: addOnTree,
				readme: readmeOf(`# Add-on\n\n## Installation\n\n${clone}`),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("starts with cloning"),
		});
	});

	it("does not count a link to another My Home Assistant page", () => {
		expect(
			run({
				readme: readmeOf(
					"# Add-on\n\n[Open](https://my.home-assistant.io/redirect/config_flow_start/?domain=x)\n",
				),
			}).kind,
		).toBe("notMet");
	});

	it("shows an ordinary one-command install as before, ahead of the add-on reading", () => {
		expect(
			run({
				tree: addOnTree,
				readme: readmeOf(
					`# Add-on\n\n\`\`\`sh\ndocker run someone/tool\n\`\`\`\n\n## Installation\n\n${steps}`,
				),
			}),
		).toMatchObject({
			evidence: [
				{ label: "One-command install", value: "docker run someone/tool" },
				{},
				{},
			],
		});
	});
});
