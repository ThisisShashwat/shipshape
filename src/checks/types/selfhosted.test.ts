// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import { probeOf, runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf } from "../test-facts.ts";
import { selfHostedChecks } from "./selfhosted.ts";

const run = (playableUrl: string, more: Partial<Facts> = {}): Outcome =>
	runCheck(
		selfHostedChecks,
		"SELF-INSTALL-OR-DEMO",
		playableUrl,
		["self-hosted"],
		more,
	);

const repo = "https://github.com/o/r";
const demo = "https://o.github.io/r/";
const block = (...lines: string[]) =>
	readmeOf(`# Tool\n\n\`\`\`sh\n${lines.join("\n")}\n\`\`\`\n`);

describe("SELF-INSTALL-OR-DEMO, the install", () => {
	it.each([
		"docker run -p 8080:8080 someone/tool",
		"$ sudo docker run someone/tool",
		"docker compose up -d",
		"docker-compose up",
		"curl -fsSL https://tool.example/install.sh | sh",
		"wget -qO- https://tool.example/install.sh | sudo bash",
		"curl -fsSL https://tool.example/install.sh -o install.sh && sudo bash install.sh",
		"helm install tool oci://example/charts/tool",
		"pipx install tool",
		"pip install tool",
		"uv tool install tool",
		"npm i -g tool",
		"npm install --global tool",
		"npx tool",
		"brew install tool",
		"sudo apt install tool",
	])("is met by %s", (line) => {
		expect(run(repo, { readme: block(line) })).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("one-command install"),
			evidence: [{ label: "One-command install" }, { value: "no" }, {}],
		});
	});

	it.each([
		"pip install -r requirements.txt",
		"pip install .",
		"npm install",
		"npm ci",
		"make install",
		"cargo build --release",
	])("is not a one-command install: %s", (line) => {
		expect(run(repo, { readme: block(line) }).kind).toBe("notMet");
	});

	it("does not count docker run or compose when the same block clones first, and says it clones", () => {
		expect(
			run(repo, {
				readme: block(
					"git clone https://github.com/o/r",
					"cd r",
					"docker compose up",
				),
			}),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("starts with cloning"),
			evidence: [
				{ value: "none" },
				{ value: "the README starts with git clone" },
				{},
			],
		});
	});

	it("still counts a package install in a block that clones, and a docker run in another block", () => {
		expect(
			run(repo, {
				readme: block("git clone https://github.com/o/r", "pipx install tool"),
			}).kind,
		).toBe("met");
		expect(
			run(repo, {
				readme: readmeOf(
					"# Tool\n\n```sh\ngit clone https://github.com/o/r\n```\n\n```sh\ndocker run someone/tool\n```\n",
				),
			}).kind,
		).toBe("met");
	});

	it("reads only shell blocks, not code in another language", () => {
		expect(
			run(repo, {
				readme: readmeOf("# Tool\n\n```js\nnpx tool\n```\n"),
			}).kind,
		).toBe("notMet");
	});
});

describe("SELF-INSTALL-OR-DEMO, the demo", () => {
	const noInstall = { readme: readmeOf("# Tool\n\nA tool.\n") };

	it("is met by a hosted page that answered", () => {
		expect(
			run(demo, { ...noInstall, playable: read(probeOf({ status: 200 })) }),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("public demo"),
			evidence: [{}, {}, { value: `${demo} answered 200`, url: demo }],
		});
	});

	it.each([
		[404, "the page answered 404"],
		[503, "the page answered 503"],
	])("is not met by a page that answers %i", (status, said) => {
		expect(
			run(demo, { ...noInstall, playable: read(probeOf({ status })) }),
		).toMatchObject({
			kind: "notMet",
			evidence: [{}, {}, { value: said }],
		});
	});

	it("is not met when the page could not be reached, or the link is only the code", () => {
		expect(
			run(demo, { ...noInstall, playable: failed({ reason: "timeout" }) }),
		).toMatchObject({
			kind: "notMet",
			evidence: [
				{},
				{},
				{ value: expect.stringContaining("could not be reached") },
			],
		});
		expect(run(repo, noInstall)).toMatchObject({
			kind: "notMet",
			evidence: [
				{},
				{},
				{ value: expect.stringContaining("not a hosted page") },
			],
		});
	});

	it("is unavailable when the page answered but a browser cannot read how", () => {
		expect(
			run(demo, {
				...noInstall,
				playable: read({ readable: false, why: { reason: "browser-cors" } }),
			}),
		).toMatchObject({
			kind: "unavailable",
			why: { reason: "browser-cors" },
		});
	});

	it("the install passes without a link, and without a README when the demo answers", () => {
		expect(run("", { readme: block("docker run someone/tool") }).kind).toBe(
			"met",
		);
		expect(
			run(demo, {
				readme: failed({ reason: "not-found" }),
				playable: read(probeOf({ status: 200 })),
			}).kind,
		).toBe("met");
	});

	it("is not met with no link and no install, and unavailable when the README could not be read", () => {
		expect(run("", noInstall)).toMatchObject({
			kind: "notMet",
			evidence: [{}, {}, { value: "no Playable URL was given" }],
		});
		expect(run(repo, { readme: failed({ reason: "timeout" }) }).kind).toBe(
			"unavailable",
		);
		expect(
			run(repo, { readme: failed({ reason: "not-found" }) }),
		).toMatchObject({
			kind: "notMet",
			evidence: [
				{ value: expect.stringContaining("the repository has no README") },
				{},
				{},
			],
		});
	});
});
