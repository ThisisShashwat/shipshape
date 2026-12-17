// The executables of the command line tool are built by scripts/sea.ts. The release workflow runs it
// on a Windows, a macOS and a Linux machine, where it cannot be run from here, so these tests do
// what they can: the names and the configuration are checked as data, the steps with a runner that
// writes down what it was asked, and the whole build for real wherever Node can (this machine, and
// every system of the CI matrix on Node 26): a tiny program is built into an executable and run.
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
	buildSea,
	canBuildSea,
	seaConfig,
	seaTarget,
	sumLine,
} from "../scripts/sea.ts";

const root = fileURLToPath(new URL("../", import.meta.url));

describe("the name of an executable", () => {
	it.each([
		["win32", "x64", "windows", "shipshape-windows-x64.exe"],
		["darwin", "arm64", "macos", "shipshape-macos-arm64"],
		["darwin", "x64", "macos", "shipshape-macos-x64"],
		["linux", "x64", "linux", "shipshape-linux-x64"],
		["linux", "arm64", "linux", "shipshape-linux-arm64"],
	])("%s on %s is %s: %s", (platform, arch, os, file) => {
		expect(seaTarget(platform, arch)).toEqual({ os, arch, file });
	});

	it("is not made up for a system or a processor nobody builds for", () => {
		expect(() => seaTarget("freebsd", "x64")).toThrow("freebsd");
		expect(() => seaTarget("linux", "ia32")).toThrow("ia32");
	});
});

describe("which Node can build one", () => {
	it.each([
		["v25.5.0", true],
		["25.5.0", true],
		["v25.9.0", true],
		["v26.0.0", true],
		["v27.1.0", true],
		["v25.4.9", false],
		["v25.0.0", false],
		["v24.12.0", false],
		["v22.12.0", false],
	])("%s: %s", (version, can) => {
		expect(canBuildSea(version)).toBe(can);
	});
});

describe("the configuration and the sum", () => {
	it("embeds the bundle as an ES module, without the experimental warning", () => {
		expect(seaConfig("shipshape.mjs", "shipshape-linux-x64")).toEqual({
			main: "shipshape.mjs",
			mainFormat: "module",
			output: "shipshape-linux-x64",
			disableExperimentalSEAWarning: true,
		});
	});

	it("writes the sum as `sha256sum --check` reads it: the sum, two spaces, the name", () => {
		expect(sumLine("ab12", "shipshape-linux-x64")).toBe(
			"ab12  shipshape-linux-x64\n",
		);
	});
});

type Call = { program: string; args: string[]; folder: string };

/**
 * A runner that writes down what it is asked, and makes the output file as Node would: before it
 * returns, as a program run with `execFileSync` has, because `buildSea` reads that file at once.
 */
function recorder(folder: string, calls: Call[], executable: string) {
	return (program: string, args: string[], where: string) => {
		calls.push({ program, args, folder: where });
		if (args[0] === "--build-sea") {
			writeFileSync(join(folder, "shipshape-linux-x64"), executable);
		}
	};
}

async function folderNamed(name: string): Promise<string> {
	const folder = join(root, ".tmp", "sea-build", name);
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "shipshape.mjs"), "console.log('hi');\n");
	return folder;
}

describe("buildSea, with the build itself stood in for", () => {
	it("asks Node to build from a config of relative names, run in the folder, and sums the result", async () => {
		const folder = await folderNamed("steps");
		const calls: Call[] = [];
		// New for each run, so a file that an earlier run left cannot stand in for the one written now.
		const executable = `an executable ${randomUUID()}`;
		const built = await buildSea({
			folder,
			bundle: "shipshape.mjs",
			platform: "linux",
			arch: "x64",
			node: "the-node",
			version: "v26.0.0",
			run: recorder(folder, calls, executable),
		});

		expect(calls).toEqual([
			{ program: "the-node", args: ["--build-sea", "sea-config.json"], folder },
		]);
		const config = JSON.parse(
			await readFile(join(folder, "sea-config.json"), "utf8"),
		);
		// No path of the machine that built it goes into the executable.
		expect(config).toEqual({
			main: "shipshape.mjs",
			mainFormat: "module",
			output: "shipshape-linux-x64",
			disableExperimentalSEAWarning: true,
		});
		const sum = createHash("sha256").update(executable).digest("hex");
		expect(built).toEqual({
			file: join(folder, "shipshape-linux-x64"),
			sum,
			target: { os: "linux", arch: "x64", file: "shipshape-linux-x64" },
		});
		expect(
			await readFile(join(folder, "shipshape-linux-x64.sha256"), "utf8"),
		).toBe(`${sum}  shipshape-linux-x64\n`);
	});

	it("signs the executable on macOS, after it is built, and on no other system", async () => {
		const folder = await folderNamed("macos");
		const calls: Call[] = [];
		await writeFile(join(folder, "shipshape-macos-arm64"), "an executable");
		await buildSea({
			folder,
			bundle: "shipshape.mjs",
			platform: "darwin",
			arch: "arm64",
			node: "the-node",
			version: "v26.0.0",
			run: (program, args, where) => {
				calls.push({ program, args, folder: where });
			},
		});
		expect(calls.map((call) => call.program)).toEqual(["the-node", "codesign"]);
		expect(calls[1]?.args).toEqual(["--sign", "-", "shipshape-macos-arm64"]);
		expect(calls[1]?.folder).toBe(folder);
	});

	it("refuses a Node that has no --build-sea, and says which one it needs", async () => {
		const folder = await folderNamed("old");
		await expect(
			buildSea({
				folder,
				bundle: "shipshape.mjs",
				version: "v24.12.0",
				run: () => {
					throw new Error("must not run");
				},
			}),
		).rejects.toThrow("Node 25.5 or later");
	});
});

describe("buildSea, for real", () => {
	// Skipped only on a Node older than 25.5, which has no `--build-sea` (the test above shows the refusal it gives there).
	it.skipIf(!canBuildSea(process.version))(
		"builds a program into an executable that runs with no Node beside it, and the sum is right",
		async () => {
			const folder = join(root, ".tmp", "sea");
			await mkdir(folder, { recursive: true });
			await writeFile(
				join(folder, "hello.mjs"),
				[
					"const greeting = await Promise.resolve('hello');",
					"console.log([greeting, ...process.argv.slice(2)].join(' '));",
					"process.exitCode = 3;",
					"",
				].join("\n"),
			);
			const built = await buildSea({ folder, bundle: "hello.mjs" });

			const ran = spawnSync(built.file, ["from", "the", "executable"], {
				encoding: "utf8",
				env: { PATH: "" },
			});
			expect(ran.error).toBeUndefined();
			expect(ran.stdout).toBe("hello from the executable\n");
			expect(ran.status).toBe(3);

			const bytes = await readFile(built.file);
			expect(built.sum).toBe(createHash("sha256").update(bytes).digest("hex"));
			expect(await readFile(`${built.file}.sha256`, "utf8")).toBe(
				sumLine(built.sum, built.target.file),
			);
			// The executable records the name of its main script, so that name has no path in it.
			expect(bytes.includes(Buffer.from(root))).toBe(false);
			expect(bytes.includes(Buffer.from(root.replaceAll("/", "\\")))).toBe(
				false,
			);
		},
		120_000,
	);
});
