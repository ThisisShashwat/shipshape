// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { ProjectType } from "../../model/project-type.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf, repoFacts, treeOf } from "../test-facts.ts";
import { containerChecks } from "./containers.ts";
import {
	registryMissing,
	registryOf,
	registryUnread,
} from "./test-registry.ts";

const run = (
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
	types: ProjectType[] = ["docker-image"],
): Outcome =>
	runCheck(containerChecks, id, playableUrl, types, {
		repo: read(repoFacts()),
		...more,
	});

const hub = "https://hub.docker.com/r/someone/thing";
const labelsOf = (outcome: Outcome) =>
	"evidence" in outcome ? outcome.evidence.map((item) => item.label) : [];
const questionLabels = (id: string) =>
	ruleById.get(id)?.question?.evidence ?? [];

const image = (more: object = {}) =>
	registryOf({
		service: "docker-hub",
		name: "someone/thing",
		listing: "active",
		private: false,
		...more,
	});

describe("DOCK-PUBLISHED", () => {
	it("steps aside when there is no web link", () => {
		expect(run("DOCK-PUBLISHED", "").kind).toBe("notApplicable");
	});

	it("is met for a public Docker Hub image, with the evidence of its question in order", () => {
		const outcome = run("DOCK-PUBLISHED", hub, image());
		expect(outcome).toMatchObject({
			kind: "met",
			evidence: [{ value: "Docker Hub" }, { value: "public, active" }],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("DOCK-PUBLISHED"));
	});

	it("is not met for a private repository and for one that is not there", () => {
		expect(run("DOCK-PUBLISHED", hub, image({ private: true }))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("private"),
		});
		expect(run("DOCK-PUBLISHED", hub, registryMissing())).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("no public image named"),
		});
	});

	it("is unavailable when Docker Hub could not be read (a browser's refusal)", () => {
		expect(
			run("DOCK-PUBLISHED", hub, registryUnread({ reason: "browser-cors" })),
		).toMatchObject({ kind: "unavailable", why: { reason: "browser-cors" } });
	});

	it.each([
		["https://ghcr.io/someone/thing", "the GitHub Container Registry"],
		[
			"https://github.com/someone/repo/pkgs/container/thing",
			"the GitHub Container Registry",
		],
		["https://quay.io/repository/someone/thing", "Quay"],
		["https://gcr.io/someproject/thing", "Google Container Registry"],
		["https://public.ecr.aws/someone/thing", "Amazon ECR Public"],
	])("asks about an image on another host: %s", (link, label) => {
		const outcome = run("DOCK-PUBLISHED", link);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{ label: "Host", value: label, url: link },
				{ value: expect.stringContaining("not Docker Hub") },
			],
		});
		expect(labelsOf(outcome)).toEqual(questionLabels("DOCK-PUBLISHED"));
	});

	it.each([
		["https://o.github.io/r/", "a web page on o.github.io"],
		["https://github.com/o/r", "a repository page"],
		["https://github.com/o/r/releases", "a releases page"],
	])("is not met for %s", (link, described) => {
		expect(run("DOCK-PUBLISHED", link)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(described),
		});
	});
});

describe("DOCK-DOCKERFILE", () => {
	const readme = (markdown: string) => ({ readme: readmeOf(markdown) });
	const files = (...paths: string[]) => ({ tree: read(treeOf(...paths)) });
	const dockerRun =
		"# Tool\n\n```sh\ndocker run -p 8080:8080 someone/thing\n```\n";

	it.each([
		["a Dockerfile and docker run", ["Dockerfile"], dockerRun],
		[
			"a compose file and docker compose up",
			["compose.yaml"],
			"# T\n\n```bash\ndocker compose up -d\n```\n",
		],
		[
			"docker-compose up with a prompt and sudo",
			["docker-compose.yml"],
			"# T\n\n```\n$ sudo docker-compose up\n```\n",
		],
		["a Dockerfile in a folder", ["app/Dockerfile"], dockerRun],
		[
			"podman run",
			["Containerfile", "Dockerfile"],
			"# T\n\n```sh\npodman run x\n```\n",
		],
	])("is met for %s", (_name, paths, markdown) => {
		expect(
			run("DOCK-DOCKERFILE", "", { ...files(...paths), ...readme(markdown) }),
		).toMatchObject({ kind: "met" });
	});

	it("is met for a self-hosted project too, and names what it found", () => {
		expect(
			run(
				"DOCK-DOCKERFILE",
				"",
				{ ...files("Dockerfile"), ...readme(dockerRun) },
				["self-hosted"],
			),
		).toMatchObject({
			kind: "met",
			evidence: [
				{ label: "Dockerfile or compose file", value: "Dockerfile" },
				{
					label: "Run command in the README",
					value: "docker run -p 8080:8080 someone/thing",
				},
			],
		});
	});

	describe("a repository for HACS", () => {
		const hacs = files(
			"hacs.json",
			"custom_components/heater/manifest.json",
			"custom_components/heater/__init__.py",
		);

		it("is not applicable: it is installed into Home Assistant, so there is no Dockerfile to ask for", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...hacs, ...readme("# Heater\n\nAn integration.\n") },
					["self-hosted"],
				),
			).toMatchObject({
				kind: "notApplicable",
				summary: expect.stringContaining("installed into Home Assistant"),
			});
		});

		it("is judged as before when the person says it is also a Docker image", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...hacs, ...readme("# Heater\n\nAn integration.\n") },
					["self-hosted", "docker-image"],
				),
			).toMatchObject({ kind: "notMet" });
		});

		it("does not excuse another self-hosted project that has no Dockerfile", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...files("server.go"), ...readme("# Tool\n\nA server.\n") },
					["self-hosted"],
				),
			).toMatchObject({ kind: "notMet" });
		});
	});

	describe("a one-command install", () => {
		const installer =
			"# Tool\n\n```bash\ncurl -fsSL https://tool.example/install.sh -o install.sh && sudo bash install.sh\n```\n";

		it("is the run command of a self-hosted project, which is not an image itself", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...files("apps/api/Dockerfile"), ...readme(installer) },
					["self-hosted"],
				),
			).toMatchObject({
				kind: "met",
				evidence: [
					{ value: "apps/api/Dockerfile" },
					{
						label: "Run command in the README",
						value:
							"curl -fsSL https://tool.example/install.sh -o install.sh && sudo bash install.sh",
					},
				],
			});
		});

		it("is the run command of a Home Assistant add-on too: its install steps in Home Assistant", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{
						...files(
							"repository.yaml",
							"phonon/config.yaml",
							"phonon/Dockerfile",
						),
						...readme(
							"# Add-on\n\n## Installation\n\n1. Open the Add-on Store.\n2. Add the repository.\n3. Install it and start it.\n",
						),
					},
					["self-hosted"],
				),
			).toMatchObject({
				kind: "met",
				evidence: [
					{ value: "phonon/Dockerfile" },
					{
						label: "Run command in the README",
						value: expect.stringContaining('the 3 steps under "Installation"'),
					},
				],
			});
		});

		it("is not one for a Docker image, which is run with docker", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...files("Dockerfile"), ...readme(installer) },
					["docker-image"],
				),
			).toMatchObject({
				kind: "notMet",
				summary:
					"The repository is missing a docker run or docker compose up command in the README.",
			});
		});

		it("is not one for a self-hosted project that is also a Docker image", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...files("Dockerfile"), ...readme(installer) },
					["self-hosted", "docker-image"],
				).kind,
			).toBe("notMet");
		});

		it("does not stand in for a Dockerfile", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{ ...files("src/main.js"), ...readme(installer) },
					["self-hosted"],
				),
			).toMatchObject({
				kind: "notMet",
				summary: "The repository is missing a Dockerfile or compose.yaml.",
			});
		});

		it("prefers a docker command the README gives", () => {
			expect(
				run(
					"DOCK-DOCKERFILE",
					"",
					{
						...files("Dockerfile"),
						...readme(`${installer}\n\`\`\`sh\ndocker compose up -d\n\`\`\`\n`),
					},
					["self-hosted"],
				),
			).toMatchObject({
				kind: "met",
				evidence: [{}, { value: "docker compose up -d" }],
			});
		});
	});

	it("is not met without a Dockerfile, without a run command, and without both", () => {
		expect(
			run("DOCK-DOCKERFILE", "", {
				...files("src/main.js"),
				...readme(dockerRun),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: "The repository is missing a Dockerfile or compose.yaml.",
		});
		expect(
			run("DOCK-DOCKERFILE", "", {
				...files("Dockerfile"),
				...readme(
					"# Tool\n\nBuild it with docker build.\n\n```sh\ndocker build -t thing .\n```\n",
				),
			}),
		).toMatchObject({
			kind: "notMet",
			summary:
				"The repository is missing a docker run or docker compose up command in the README.",
		});
		expect(
			run("DOCK-DOCKERFILE", "", { ...files("a.js"), ...readme("# Tool\n") }),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(" and "),
		});
	});

	it("does not count a docker command that is only in prose", () => {
		expect(
			run("DOCK-DOCKERFILE", "", {
				...files("Dockerfile"),
				...readme("# Tool\n\nTo start it, use docker run with your image.\n"),
			}).kind,
		).toBe("notMet");
	});

	it("is unavailable when the files could not be read, steps aside for no README, and is unavailable when it could not be read", () => {
		expect(
			run("DOCK-DOCKERFILE", "", {
				tree: failed({ reason: "timeout" }),
				...readme(dockerRun),
			}).kind,
		).toBe("unavailable");
		expect(
			run("DOCK-DOCKERFILE", "", {
				...files("Dockerfile"),
				readme: failed({ reason: "not-found" }),
			}).kind,
		).toBe("notApplicable");
		expect(
			run("DOCK-DOCKERFILE", "", {
				...files("Dockerfile"),
				readme: failed({ reason: "timeout" }),
			}).kind,
		).toBe("unavailable");
	});
});
