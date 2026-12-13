import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { version } from "../package.json";
import { actionInputs, failOnValues } from "./cli/action-command.ts";

// The action cannot run here (it runs in a GitHub Actions job, and downloads a released file that
// does not exist before the first release tag), so these tests keep its file readable, its inputs and
// outputs in step with the command it runs and with the README, and its safety rules from being edited away.

/** A GitHub Actions expression: `${{ github.token }}`. */
const expression = (inner: string) => `\${{ ${inner} }}`;

type Step = {
	id?: string;
	name?: string;
	uses?: string;
	run?: string;
	shell?: string;
	env?: Record<string, string>;
	with?: Record<string, unknown>;
};
type Input = { description: string; required: boolean; default: string };
type Action = {
	name: string;
	description: string;
	inputs: Record<string, Input>;
	outputs: Record<string, { description: string; value: string }>;
	runs: { using: string; steps: Step[] };
};

const text = readFileSync("action.yml", "utf8");
const action = parse(text) as Action;
const steps = action.runs.steps;
const checkStep = steps.find((step) => step.id === "check");
const downloadStep = steps.find(
	(step) =>
		step.name === "Get the shipshape release" ||
		step.run?.includes("gh release download"),
);

describe("action.yml", () => {
	it("is a composite action with a name and a description", () => {
		expect(action.name).toBe("shipshape");
		expect(action.description.length).toBeGreaterThan(20);
		expect(action.runs.using).toBe("composite");
	});

	it("has every input of the command, each described, none required, so a bare `uses` works", () => {
		const names = Object.keys(action.inputs).sort();
		expect(names).toEqual(
			[
				"description",
				"fail-on",
				"playable-url",
				"program",
				"program-file",
				"screenshot-url",
				"types",
				"version",
			].sort(),
		);
		for (const [name, input] of Object.entries(action.inputs)) {
			expect(input.description.length, name).toBeGreaterThan(20);
			expect(input.required, name).toBe(false);
		}
	});

	it("fails the job for a required rule by default, and names the values fail-on takes", () => {
		expect(action.inputs["fail-on"]?.default).toBe("required");
		for (const value of failOnValues) {
			expect(action.inputs["fail-on"]?.description).toContain(value);
		}
	});

	it("gives the check step every setting the command reads, from the input of the same name", () => {
		expect(checkStep).toBeDefined();
		for (const variable of Object.values(actionInputs)) {
			const input = variable
				.replace(/^INPUT_/, "")
				.toLowerCase()
				.replaceAll("_", "-");
			expect(checkStep?.env?.[variable], variable).toBe(
				`\${{ inputs.${input} }}`,
			);
			expect(action.inputs[input], input).toBeDefined();
		}
	});

	it("passes the job's own token to the check and no other credential", () => {
		expect(checkStep?.env?.GITHUB_TOKEN).toBe(expression("github.token"));
		expect(text).not.toContain("secrets.");
	});

	it("has the outputs the command writes, each from the check step", () => {
		expect(Object.keys(action.outputs).sort()).toEqual([
			"failed",
			"verdict",
			"waiting",
			"warnings",
		]);
		for (const [name, output] of Object.entries(action.outputs)) {
			expect(output.value, name).toBe(`\${{ steps.check.outputs.${name} }}`);
			expect(output.description.length, name).toBeGreaterThan(10);
		}
	});

	it("gives every step that runs a script a shell, as a composite action needs", () => {
		for (const step of steps) {
			if (step.run !== undefined) expect(step.shell).toBe("bash");
		}
	});

	it("never puts an input into a script: inputs reach the shell through the environment only", () => {
		for (const step of steps) {
			if (step.run !== undefined) {
				expect(step.run).not.toContain("${{");
			}
		}
	});

	it("pins every action it uses to a major version", () => {
		for (const step of steps) {
			if (step.uses !== undefined)
				expect(step.uses).toMatch(/^[\w-]+\/[\w-]+@v\d+$/);
		}
	});

	it("sets Node up for the released file, which needs 22.12 or newer", () => {
		const setup = steps.find((step) =>
			step.uses?.startsWith("actions/setup-node@"),
		);
		expect(Number(setup?.with?.["node-version"])).toBeGreaterThanOrEqual(22);
	});

	it("downloads the release of the action's own tag from the action's own repository, and checks its sum before running it", () => {
		const script = downloadStep?.run ?? "";
		expect(downloadStep?.env?.ACTION_REPOSITORY).toBe(
			expression("github.action_repository"),
		);
		expect(downloadStep?.env?.ACTION_REF).toBe(expression("github.action_ref"));
		expect(script).toContain("set -euo pipefail");
		expect(script).toContain("gh release download");
		expect(script).toContain("shipshape.mjs*");
		const sum = script.indexOf("sha256sum --check shipshape.mjs.sha256");
		expect(sum).toBeGreaterThan(script.indexOf("gh release download"));
		expect(steps.indexOf(downloadStep as Step)).toBeLessThan(
			steps.indexOf(checkStep as Step),
		);
		expect(checkStep?.run).toContain('shipshape.mjs" action');
	});
});

describe("the workflow in the README", () => {
	const readme = readFileSync("README.md", "utf8");
	// The block sits inside a list item, so its lines are indented as the fence is: take that off.
	const fenced =
		/^([ \t]*)```yaml\n([ \t]*name: shipshape[\s\S]*?)\n\1```/m.exec(readme);
	const block = fenced?.[2]
		?.split("\n")
		.map((line) => line.slice(fenced[1]?.length ?? 0))
		.join("\n");
	const workflow =
		block === undefined
			? undefined
			: (parse(block) as {
					jobs: Record<string, { steps: Step[] }>;
				});
	const used = Object.values(workflow?.jobs ?? {})
		.flatMap((job) => job.steps)
		.find((step) => step.uses?.startsWith("ThisisShashwat/shipshape@"));

	it("is there, and parses", () => {
		expect(workflow).toBeDefined();
		expect(used).toBeDefined();
	});

	it("uses the action at a version tag, with inputs the action has", () => {
		expect(used?.uses).toMatch(/^ThisisShashwat\/shipshape@v\d+\.\d+\.\d+$/);
		for (const name of Object.keys(used?.with ?? {})) {
			expect(action.inputs[name], name).toBeDefined();
		}
	});

	it("uses the release that package.json names, so a version bump cannot leave makers on an older one", () => {
		expect(used?.uses).toBe(`ThisisShashwat/shipshape@v${version}`);
		expect(action.inputs.version?.description).toContain(
			`such as v${version}.`,
		);
		expect(readme).toContain(`\`version\` (a release such as \`v${version}\`;`);
	});

	it("asks for the least a job can: read access, and no checkout step", () => {
		expect(block).toContain("contents: read");
		expect(block).not.toContain("actions/checkout");
	});

	it("names every input and output, and says the first run follows the first release", () => {
		for (const name of [
			...Object.keys(action.inputs),
			...Object.keys(action.outputs),
		]) {
			expect(readme, name).toContain(`\`${name}\``);
		}
		expect(readme).toContain(
			"its first real run follows the first release tag",
		);
	});
});
