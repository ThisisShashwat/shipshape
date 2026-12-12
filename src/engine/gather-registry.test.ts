// Synthetic: the Code URL is not a repository link, so nothing is read from GitHub, and the type is
// chosen by the submission; the answers are written here. The recorded answers (fixtures/registries)
// are used in gather.test.ts and check.test.ts.
import { describe, expect, it } from "vitest";
import { FixtureTransport, type Recorded } from "../fetch/fixture.ts";
import { registryAddress } from "../fetch/registries.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { RegistryService } from "../model/registry.ts";
import { gather } from "./gather.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");
const json = { "content-type": "application/json" };

function registryAnswer(
	service: RegistryService,
	name: string,
	reply: Partial<Recorded>,
): Recorded {
	return {
		url: registryAddress(service, name),
		status: 200,
		headers: json,
		...reply,
	};
}

/** The probe of the Playable URL is recorded too, because it is asked beside the registry. */
const page = (url: string): Recorded => ({
	url,
	status: 200,
	headers: { "content-type": "text/html" },
	body: "<title>a page</title>",
});

async function gatherFor(
	playableUrl: string,
	types: ProjectType[],
	recordings: Recorded[],
) {
	const transport = FixtureTransport.fromRecordings(recordings);
	const facts = await gather(
		{ codeUrl: "not a repository link", playableUrl, types },
		transport,
		{ now: clock },
	);
	return { facts, transport };
}

describe("gather reads the registry of the Playable URL", () => {
	it("asks npm for a package page and keeps what it says", async () => {
		const link = "https://www.npmjs.com/package/tool";
		const { facts, transport } = await gatherFor(
			link,
			["cli"],
			[
				page(link),
				registryAnswer("npm", "tool", {
					body: JSON.stringify({ name: "tool", bin: { tool: "cli.js" } }),
				}),
			],
		);
		expect(facts.registry).toMatchObject({
			ok: true,
			value: { service: "npm", name: "tool", found: true, commands: ["tool"] },
			source: {
				label: "the npm registry",
				url: link,
				readAt: "2026-12-12T12:00:00.000Z",
			},
		});
		expect(transport.requested).toContain(registryAddress("npm", "tool"));
		expect(transport.unrecorded).toEqual([]);
	});

	it("keeps a package that is not there as an answer, not as a failure", async () => {
		const link = "https://pypi.org/project/nothing/";
		const { facts } = await gatherFor(
			link,
			["library"],
			[
				page(link),
				registryAnswer("pypi", "nothing", { status: 404, body: "" }),
			],
		);
		expect(facts.registry).toMatchObject({
			ok: true,
			value: { found: false, status: 404 },
		});
	});

	it("asks Firefox Add-ons for an extension, Modrinth for a mod, Docker Hub for an image", async () => {
		const cases: [string, ProjectType, RegistryService, string][] = [
			[
				"https://addons.mozilla.org/en-US/firefox/addon/tool/",
				"browser-extension",
				"firefox-addons",
				"tool",
			],
			["https://modrinth.com/mod/tool", "mod-plugin", "modrinth", "tool"],
			[
				"https://hub.docker.com/r/someone/tool",
				"docker-image",
				"docker-hub",
				"someone/tool",
			],
		];
		for (const [link, type, service, name] of cases) {
			const { facts, transport } = await gatherFor(
				link,
				[type],
				[
					page(link),
					registryAnswer(service, name, {
						body: JSON.stringify({ name: "tool", status: "public" }),
					}),
				],
			);
			expect(facts.registry?.ok, link).toBe(true);
			expect(transport.requested, link).toContain(
				registryAddress(service, name),
			);
		}
	});

	it("does not ask for a link that is no registry page, and says why", async () => {
		const links = [
			"https://github.com/someone/tool/releases",
			"https://rubygems.org/gems/tool",
			"https://someone.github.io/tool/",
		];
		for (const link of links) {
			const { facts, transport } = await gatherFor(link, ["cli"], [page(link)]);
			expect(facts.registry, link).toMatchObject({
				ok: false,
				why: { reason: "invalid-link" },
			});
			expect(
				transport.requested.filter((url) => url !== link),
				link,
			).toEqual([]);
		}
	});

	it("asks nothing for a type whose rules do not use a registry", async () => {
		const link = "https://www.npmjs.com/package/tool";
		const { facts, transport } = await gatherFor(
			link,
			["web-app"],
			[page(link)],
		);
		expect(facts.registry).toBeUndefined();
		expect(transport.requested).not.toContain(registryAddress("npm", "tool"));
	});

	it("a registry's rate limit is a reason on its own fact and stops nothing else", async () => {
		const link = "https://crates.io/crates/tool";
		const { facts } = await gatherFor(
			link,
			["cli"],
			[
				page(link),
				registryAnswer("crates", "tool", {
					status: 429,
					headers: { ...json, "retry-after": "60" },
					body: "",
				}),
			],
		);
		expect(facts.registry).toMatchObject({
			ok: false,
			why: { reason: "rate-limited", service: "crates.io" },
		});
		expect(facts.playable?.ok).toBe(true);
	});

	it("says so when a browser may not read the registry", async () => {
		const link = "https://www.npmjs.com/package/tool";
		const transport = FixtureTransport.fromRecordings(
			[
				page(link),
				registryAnswer("npm", "tool", { error: { reason: "browser-cors" } }),
			],
			"browser",
		);
		const facts = await gather(
			{ codeUrl: "not a repository link", playableUrl: link, types: ["cli"] },
			transport,
			{ now: clock },
		);
		expect(facts.registry).toMatchObject({
			ok: false,
			why: { reason: "browser-cors" },
		});
	});
});
