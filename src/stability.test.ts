import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { actionInputs } from "./cli/action-command.ts";
import { couldNotRun, verdictExitCodes } from "./cli/exit-code.ts";
import { runWith } from "./cli/test-io.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "./fetch/fixture-disk.ts";

// The README's promise for the 1.x releases (what does not change) is only worth something while it
// names what the tool really has: a command, an exit code or a report field added without the
// promise noticing would be a thing nobody agreed to keep.

const readme = readFileSync("README.md", "utf8");
const heading = "## What stays the same in 1.x";
const start = readme.indexOf(heading);
const section = readme.slice(start, readme.indexOf("\n## ", start + 1));

describe("the README's promise for 1.x", () => {
	it("is there, between the status and the documentation", () => {
		expect(start).toBeGreaterThan(readme.indexOf("\n## Status"));
		expect(start).toBeLessThan(readme.indexOf("\n## Documentation"));
	});

	it("names every command of the command line", () => {
		for (const command of ["check", "batch", "rules", "programs", "action"]) {
			expect(section, command).toContain(`\`${command}\``);
		}
	});

	it("gives the exit codes of check, as the command line has them", () => {
		for (const [verdict, code] of Object.entries(verdictExitCodes)) {
			expect(section, verdict).toContain(
				`${code} ${verdict.replace("-", " ")}`,
			);
		}
		expect(section).toContain(`${couldNotRun} the check could not run`);
	});

	it("names every field of the JSON report the command line writes", async () => {
		const transport = await loadFixtures([
			fixtureFolder("ramazancetinkaya__snake-game"),
			pagesFolder,
			imagesFolder,
			registriesFolder,
		]);
		const { out } = await runWith(
			[
				"check",
				"https://github.com/ramazancetinkaya/snake-game",
				"--playable",
				"https://ramazancetinkaya.github.io/snake-game/",
				"--program",
				"macondo",
				"--json",
			],
			{ deps: { transport } },
		);
		const fields = Object.keys(JSON.parse(out));
		expect(fields).toContain("program");
		for (const field of fields) {
			expect(section, field).toContain(`\`${field}\``);
		}
	});

	it("names every input of the action, which the environment variables of its command stand for", () => {
		const names = Object.keys(actionInputs).map((name) =>
			name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
		);
		for (const name of [...names, "version"]) {
			expect(section, name).toContain(`\`${name}\``);
		}
	});
});
