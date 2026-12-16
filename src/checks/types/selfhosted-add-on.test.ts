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

	describe("a repository with the one add-on and no repository.yaml", () => {
		// The shape of stuartparmenter/rtl433-addon: the add-on's files at the top, an "Installation"
		// section of five numbered steps ("1. Install the add-on."), and no one-click link. It was told
		// it had no install because the reading asked for a repository.yaml.
		const readme = `# Add-on\n\n## Installation\n\n${steps}`;

		it("counts the steps under a set-up heading when the add-on's files sit side by side at the top", () => {
			expect(
				run({
					tree: read(
						treeOf(
							"config.yaml",
							"build.yaml",
							"Dockerfile",
							"run.sh",
							"README.md",
						),
					),
					readme: readmeOf(readme),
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

		it("names the installation section, not a list of requirements that comes before it", () => {
			// rtl433's README: "Prerequisites" (three numbered things to have), then "Installation".
			const outcome = run({
				tree: read(treeOf("config.yaml", "Dockerfile", "DOCS.md")),
				readme: readmeOf(
					`# Add-on\n\n## Prerequisites\n\n1. A dongle.\n2. Home Assistant OS.\n3. Some sensors.\n\n## Installation\n\n${steps}`,
				),
			});
			expect(outcome).toMatchObject({
				kind: "met",
				evidence: [
					{
						value: expect.stringContaining('the 4 steps under "Installation"'),
					},
					{},
					{},
				],
			});
		});

		it("counts them when the files are in a folder", () => {
			expect(
				run({
					tree: read(
						treeOf("gitea/config.yaml", "gitea/Dockerfile", "gitea/DOCS.md"),
					),
					readme: readmeOf(readme),
				}).kind,
			).toBe("met");
		});

		it("does not count them for a project that has only a config.yaml beside a Dockerfile: a bot has both", () => {
			expect(
				run({
					tree: read(treeOf("config.yaml", "Dockerfile", "bot.py")),
					readme: readmeOf(readme),
				}).kind,
			).toBe("notMet");
		});
	});

	describe("an install written as a sentence", () => {
		// Counted on 46 saved add-on READMEs with a repository.yaml: 4 had no numbered or bulleted steps
		// (a4ng3i/ha-apps, ALERTua/ha-public-dashboard, andrewjswan/alert-map-proxy-addon, social-home-io/ha-app)
		// and failed the install rule, though each says to add the repository in the add-on store.
		const prose =
			"In Home Assistant: **Settings -> Add-ons -> Add-on Store -> Repositories**, add this repository's address. Then install the add-on from the store.\n";

		it("counts a set-up section that names the add-on store", () => {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf(`# Add-on repository\n\n## Installing\n\n${prose}`),
				}),
			).toMatchObject({
				kind: "met",
				evidence: [
					{
						value: expect.stringContaining('the section "Installing"'),
					},
					{},
					{},
				],
			});
		});

		it("counts a heading about adding the repository, which no set-up word names", () => {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf(
						`# Social Home add-on repository\n\n## Add the repository\n\n${prose}`,
					),
				}),
			).toMatchObject({
				kind: "met",
				evidence: [
					{
						value: expect.stringContaining('the section "Add the repository"'),
					},
					{},
					{},
				],
			});
		});

		it("reads the path Settings > Add-ons as naming the store, and the Apps the store is called now", () => {
			for (const words of [
				"Open Settings → Add-ons and add the repository.",
				"Open Settings > Apps and add the repository.",
			]) {
				expect(
					run({
						tree: addOnTree,
						readme: readmeOf(`# A\n\n## Installation\n\n${words}\n`),
					}).kind,
				).toBe("met");
			}
		});

		it("does not count a README that names no store: a set-up section is not an install by itself", () => {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf("# Add-on\n\n## Installation\n\nRun the thing.\n"),
				}).kind,
			).toBe("notMet");
		});

		it("does not count the store named where there is no set-up section, or only in the title", () => {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf(
						"# The add-on store repository\n\nA tool for the Add-on Store.\n\n## License\n\nMIT\n",
					),
				}).kind,
			).toBe("notMet");
		});

		it("does not count Apple's App Store, or a project that is not a repository of add-ons", () => {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf(
						"# A\n\n## Installation\n\nGet it from the App Store.\n",
					),
				}).kind,
			).toBe("notMet");
			expect(
				run({
					tree: read(treeOf("server.go", "Dockerfile")),
					readme: readmeOf(`# A\n\n## Installation\n\n${prose}`),
				}).kind,
			).toBe("notMet");
		});

		it("does not count a section whose code block clones the repository first", () => {
			expect(
				run({
					tree: addOnTree,
					readme: readmeOf(
						`# A\n\n## Installation\n\n${prose}\n\`\`\`sh\ngit clone https://github.com/o/r\n\`\`\`\n`,
					),
				}).kind,
			).toBe("notMet");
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
