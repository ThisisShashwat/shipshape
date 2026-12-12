// Synthetic: every answer here is written in the test, in the shape the registry's documentation and
// a look at real answers on 2026-12-12 showed. The recorded answers are tested in registries-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import type { RegistryService } from "../model/registry.ts";
import { FixtureTransport, type Recorded } from "./fixture.ts";
import { getRegistry, registryAddress, registryPage } from "./registries.ts";

const now = () => new Date("2026-12-12T12:00:00.000Z");
const json = { "content-type": "application/json" };

function answering(
	service: RegistryService,
	name: string,
	reply: Partial<Recorded>,
	kind: "node" | "browser" = "node",
): FixtureTransport {
	return FixtureTransport.fromRecordings(
		[
			{
				url: registryAddress(service, name),
				status: 200,
				headers: json,
				...reply,
			},
		],
		kind,
	);
}

async function ask(
	service: RegistryService,
	name: string,
	reply: Partial<Recorded>,
) {
	return getRegistry(answering(service, name, reply), service, name, { now });
}

describe("registry addresses", () => {
	it.each<[RegistryService, string, string, string]>([
		[
			"npm",
			"left-pad",
			"https://registry.npmjs.org/left-pad/latest",
			"https://www.npmjs.com/package/left-pad",
		],
		[
			"npm",
			"@scope/tool",
			"https://registry.npmjs.org/@scope%2Ftool/latest",
			"https://www.npmjs.com/package/@scope/tool",
		],
		[
			"pypi",
			"requests",
			"https://pypi.org/pypi/requests/json",
			"https://pypi.org/project/requests/",
		],
		[
			"crates",
			"serde",
			"https://crates.io/api/v1/crates/serde",
			"https://crates.io/crates/serde",
		],
		[
			"firefox-addons",
			"ublock-origin",
			"https://addons.mozilla.org/api/v5/addons/addon/ublock-origin/",
			"https://addons.mozilla.org/firefox/addon/ublock-origin/",
		],
		[
			"modrinth",
			"sodium",
			"https://api.modrinth.com/v2/project/sodium",
			"https://modrinth.com/project/sodium",
		],
		[
			"docker-hub",
			"someone/thing",
			"https://hub.docker.com/v2/namespaces/someone/repositories/thing",
			"https://hub.docker.com/r/someone/thing",
		],
		[
			"docker-hub",
			"nginx",
			"https://hub.docker.com/v2/namespaces/library/repositories/nginx",
			"https://hub.docker.com/_/nginx",
		],
	])("%s %s", (service, name, api, page) => {
		expect(registryAddress(service, name)).toBe(api);
		expect(registryPage(service, name)).toBe(page);
	});

	it("encodes a name that holds odd characters", () => {
		expect(registryAddress("pypi", "a b/c")).toBe(
			"https://pypi.org/pypi/a%20b%2Fc/json",
		);
	});
});

describe("npm", () => {
	const body = (extra: object) => JSON.stringify({ name: "tool", ...extra });

	it("keeps the repository, the homepage and the commands of a bin object", async () => {
		const fact = await ask("npm", "tool", {
			body: body({
				repository: { type: "git", url: "git+https://github.com/o/tool.git" },
				homepage: "https://tool.example",
				bin: { tool: "bin/tool.js", other: "bin/other.js" },
			}),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				service: "npm",
				name: "tool",
				status: 200,
				found: true,
				links: [
					{ field: "repository", url: "git+https://github.com/o/tool.git" },
					{ field: "homepage", url: "https://tool.example" },
				],
				commands: ["tool", "other"],
			},
			source: {
				label: "the npm registry",
				url: "https://www.npmjs.com/package/tool",
				readAt: "2026-12-12T12:00:00.000Z",
			},
		});
	});

	it("reads a repository written as a string and a bin written as a string", async () => {
		const fact = await ask("npm", "@scope/tool", {
			body: body({ repository: "github:o/tool", bin: "cli.js" }),
		});
		expect(fact.ok && fact.value.links).toEqual([
			{ field: "repository", url: "github:o/tool" },
		]);
		expect(fact.ok && fact.value.commands).toEqual(["tool"]);
	});

	it("says there are no commands when the package has no bin", async () => {
		const fact = await ask("npm", "tool", { body: body({}) });
		expect(fact.ok && fact.value.commands).toEqual([]);
		expect(fact.ok && fact.value.links).toEqual([]);
	});

	it("takes 404 as an answer: the package is not there", async () => {
		const fact = await ask("npm", "tool", { status: 404, body: '"Not Found"' });
		expect(fact).toMatchObject({
			ok: true,
			value: { found: false, status: 404, links: [] },
		});
	});
});

describe("PyPI", () => {
	it("keeps home_page and every project URL by its label, and says nothing of commands", async () => {
		const fact = await ask("pypi", "tool", {
			body: JSON.stringify({
				info: {
					name: "tool",
					home_page: "https://tool.example",
					project_urls: {
						Source: "https://github.com/o/tool",
						Empty: "",
					},
				},
			}),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				found: true,
				links: [
					{ field: "home_page", url: "https://tool.example" },
					{ field: "Source", url: "https://github.com/o/tool" },
				],
			},
		});
		expect(fact.ok && "commands" in fact.value).toBe(false);
	});

	it("copes with null links", async () => {
		const fact = await ask("pypi", "tool", {
			body: JSON.stringify({
				info: { name: "tool", home_page: null, project_urls: null },
			}),
		});
		expect(fact.ok && fact.value.links).toEqual([]);
	});

	it("takes 404 as an answer", async () => {
		const fact = await ask("pypi", "tool", {
			status: 404,
			body: '{"message":"Not Found"}',
		});
		expect(fact.ok && fact.value.found).toBe(false);
	});
});

describe("crates.io", () => {
	const crate = {
		name: "tool",
		repository: "https://github.com/o/tool",
		homepage: null,
		newest_version: "0.2.0",
	};

	it("reads the commands of the newest version, not of the first listed", async () => {
		const fact = await ask("crates", "tool", {
			body: JSON.stringify({
				crate,
				versions: [
					{ num: "0.1.0", bin_names: [] },
					{ num: "0.2.0", bin_names: ["tool"] },
				],
			}),
		});
		expect(fact.ok && fact.value.commands).toEqual(["tool"]);
		expect(fact.ok && fact.value.links).toEqual([
			{ field: "repository", url: "https://github.com/o/tool" },
		]);
	});

	it("falls back to the first version, and to no statement when there is no list", async () => {
		const first = await ask("crates", "tool", {
			body: JSON.stringify({
				crate: { name: "tool" },
				versions: [{ num: "1.0.0", bin_names: ["x"] }],
			}),
		});
		expect(first.ok && first.value.commands).toEqual(["x"]);
		const none = await ask("crates", "tool", {
			body: JSON.stringify({ crate }),
		});
		expect(none.ok && "commands" in none.value).toBe(false);
	});

	it("takes 404 as an answer", async () => {
		const fact = await ask("crates", "tool", {
			status: 404,
			body: '{"errors":[{"detail":"crate `tool` does not exist"}]}',
		});
		expect(fact.ok && fact.value.found).toBe(false);
	});
});

describe("Firefox Add-ons", () => {
	it("keeps the status and whether the add-on is disabled", async () => {
		const fact = await ask("firefox-addons", "tool", {
			body: JSON.stringify({
				slug: "tool",
				status: "public",
				is_disabled: false,
			}),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: { found: true, listing: "public", disabled: false },
		});
	});

	it("reads a disabled add-on", async () => {
		const fact = await ask("firefox-addons", "tool", {
			body: JSON.stringify({ status: "public", is_disabled: true }),
		});
		expect(fact.ok && fact.value.disabled).toBe(true);
	});

	it.each([401, 403, 404])(
		"takes %s as an answer: not public or not there",
		async (status) => {
			const fact = await ask("firefox-addons", "tool", {
				status,
				body: '{"detail":"Not found."}',
			});
			expect(fact).toMatchObject({
				ok: true,
				value: { found: false, status },
			});
		},
	);
});

describe("Modrinth", () => {
	it("keeps the status and the project type", async () => {
		const fact = await ask("modrinth", "tool", {
			body: JSON.stringify({
				slug: "tool",
				status: "approved",
				project_type: "mod",
				source_url: "https://github.com/o/tool",
			}),
		});
		expect(fact).toMatchObject({
			ok: true,
			value: {
				found: true,
				listing: "approved",
				projectType: "mod",
				links: [{ field: "source_url", url: "https://github.com/o/tool" }],
			},
		});
	});

	it("takes a 404 with an empty body as an answer", async () => {
		const fact = await ask("modrinth", "tool", { status: 404, body: "" });
		expect(fact.ok && fact.value.found).toBe(false);
	});
});

describe("Docker Hub", () => {
	it("keeps whether the repository is private and its status", async () => {
		const open = await ask("docker-hub", "someone/thing", {
			body: JSON.stringify({
				name: "thing",
				is_private: false,
				status_description: "active",
			}),
		});
		expect(open).toMatchObject({
			ok: true,
			value: { found: true, private: false, listing: "active" },
		});
		const closed = await ask("docker-hub", "someone/thing", {
			body: JSON.stringify({ name: "thing", is_private: true }),
		});
		expect(closed.ok && closed.value.private).toBe(true);
	});

	it("takes 404 as an answer", async () => {
		const fact = await ask("docker-hub", "someone/thing", {
			status: 404,
			body: '{"message":"object not found"}',
		});
		expect(fact.ok && fact.value.found).toBe(false);
	});
});

describe("answers that are not readable", () => {
	it("maps 429 to a rate limit named for the registry, with the Retry-After time", async () => {
		const fact = await ask("crates", "tool", {
			status: 429,
			headers: { ...json, "retry-after": "30" },
			body: "",
		});
		expect(fact).toMatchObject({
			ok: false,
			why: {
				reason: "rate-limited",
				service: "crates.io",
				resetAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
			},
		});
	});

	it("maps a refusal that is not an answer to forbidden", async () => {
		const fact = await ask("npm", "tool", { status: 403, body: "" });
		expect(fact).toMatchObject({ ok: false, why: { reason: "forbidden" } });
	});

	it("maps a server error to a network reason that names the registry and the status", async () => {
		const fact = await ask("pypi", "tool", { status: 503, body: "" });
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network", detail: "PyPI answered 503" },
		});
	});

	it("says too-large for a body that was cut", async () => {
		const fact = await ask("npm", "tool", {
			body: '{"name":"to',
			truncated: true,
		});
		expect(fact).toMatchObject({ ok: false, why: { reason: "too-large" } });
	});

	it("says so when the body is not JSON", async () => {
		const fact = await ask("npm", "tool", { body: "<html>maintenance</html>" });
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "network", detail: expect.stringContaining("not JSON") },
		});
	});

	it("says so when the JSON is not the kind of answer expected", async () => {
		const fact = await ask("npm", "tool", { body: '["a list"]' });
		expect(fact).toMatchObject({
			ok: false,
			why: {
				reason: "network",
				detail: expect.stringContaining("does not read"),
			},
		});
	});

	it("passes on a browser's refusal to read the site, with the page to open", async () => {
		const transport = answering(
			"npm",
			"tool",
			{ error: { reason: "browser-cors" } },
			"browser",
		);
		const fact = await getRegistry(transport, "npm", "tool", { now });
		expect(fact).toMatchObject({
			ok: false,
			why: { reason: "browser-cors" },
			source: { url: "https://www.npmjs.com/package/tool" },
		});
	});
});

describe("the gap a site asks for", () => {
	const crates = (name: string) => ({
		url: registryAddress("crates", name),
		status: 200,
		headers: json,
		body: JSON.stringify({ crate: { name } }),
	});

	it("holds crates.io to one request a second on one transport, and no other host", async () => {
		const transport = FixtureTransport.fromRecordings([
			crates("a"),
			crates("b"),
			{
				url: registryAddress("npm", "a"),
				status: 200,
				headers: json,
				body: JSON.stringify({ name: "a" }),
			},
		]);
		const waits: number[] = [];
		const sleep = async (ms: number) => {
			waits.push(ms);
		};
		await getRegistry(transport, "crates", "a", { now, sleep });
		await getRegistry(transport, "npm", "a", { now, sleep });
		await getRegistry(transport, "crates", "b", { now, sleep });
		expect(waits).toHaveLength(1);
		expect(waits[0]).toBeGreaterThan(800);
		expect(waits[0]).toBeLessThanOrEqual(1000);
	});

	it("makes requests that start together queue one second apart", async () => {
		const transport = FixtureTransport.fromRecordings([
			crates("a"),
			crates("b"),
			crates("c"),
		]);
		const waits: number[] = [];
		const sleep = async (ms: number) => {
			waits.push(ms);
		};
		await Promise.all(
			["a", "b", "c"].map((name) =>
				getRegistry(transport, "crates", name, { now, sleep }),
			),
		);
		expect(waits).toHaveLength(2);
		const [first = 0, second = 0] = waits.sort((x, y) => x - y);
		expect(first).toBeGreaterThan(800);
		expect(second).toBeGreaterThan(first + 800);
	});

	it("does not hold back another transport", async () => {
		const waits: number[] = [];
		const sleep = async (ms: number) => {
			waits.push(ms);
		};
		for (const name of ["a", "b"]) {
			const transport = FixtureTransport.fromRecordings([crates(name)]);
			await getRegistry(transport, "crates", name, { now, sleep });
		}
		expect(waits).toEqual([]);
	});
});
