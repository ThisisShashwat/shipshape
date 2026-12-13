// Builds the command line tool as one executable with Node's single executable applications: the
// bundle `dist-cli/shipshape.mjs` is embedded in a copy of the Node binary that runs this script, so
// the tool runs on a machine that has no Node. The build is `node --build-sea` (Node 25.5 or later,
// https://nodejs.org/api/single-executable-applications.html), which needs no other tool. An
// executable is for the system and the processor it was built on: the release builds one on each.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export type SeaTarget = {
	os: "windows" | "macos" | "linux";
	arch: "x64" | "arm64";
	/** The file name: `shipshape-windows-x64.exe`, `shipshape-macos-arm64`, `shipshape-linux-x64`. */
	file: string;
};

const systems: Record<string, SeaTarget["os"]> = {
	win32: "windows",
	darwin: "macos",
	linux: "linux",
};

/** What an executable built on this platform and processor is called (`process.platform` and `process.arch`). */
export function seaTarget(platform: string, arch: string): SeaTarget {
	const os = systems[platform];
	if (os === undefined) {
		throw new Error(`no executable is built for the platform ${platform}`);
	}
	if (arch !== "x64" && arch !== "arm64") {
		throw new Error(`no executable is built for the processor ${arch}`);
	}
	const suffix = os === "windows" ? ".exe" : "";
	return { os, arch, file: `shipshape-${os}-${arch}${suffix}` };
}

/** Whether this version of Node has `--build-sea`, which came with 25.5.0. */
export function canBuildSea(nodeVersion: string): boolean {
	const [major = 0, minor = 0] = nodeVersion
		.replace(/^v/, "")
		.split(".")
		.map(Number);
	return major > 25 || (major === 25 && minor >= 5);
}

/** The configuration `node --build-sea` reads. The bundle is an ES module, so that is its format. */
export function seaConfig(main: string, output: string) {
	return {
		main,
		mainFormat: "module",
		output,
		disableExperimentalSEAWarning: true,
	};
}

/** The line `sha256sum` writes and `sha256sum --check` reads: the sum, two spaces, the file's name. */
export const sumLine = (sum: string, file: string): string =>
	`${sum}  ${file}\n`;

export type SeaOptions = {
	/** The folder that holds the bundle, and where the executable and its sum are written. */
	folder: string;
	/** The name of the bundle to embed, in that folder: `shipshape.mjs`. */
	bundle: string;
	platform?: string;
	arch?: string;
	/** The Node that builds, and whose binary is copied into the executable. */
	node?: string;
	version?: string;
	/** Runs a program in a folder, and returns when it has finished (what it wrote is read at once); its output is shown. Tests replace it. */
	run?: (program: string, args: string[], folder: string) => void;
};

export type SeaBuild = { file: string; sum: string; target: SeaTarget };

const show = (program: string, args: string[], folder: string) => {
	execFileSync(program, args, { cwd: folder, stdio: "inherit" });
};

/**
 * Builds the executable for the system this runs on, and writes `<name>.sha256` beside it in the
 * form `sha256sum --check` reads. Every name given to Node is relative to the folder, which is where
 * it runs: the executable records the name of its main script, and an absolute one would put the
 * path of the machine that built it into a file that is handed to other people. An executable made
 * on macOS has to be signed to run at all, so it gets an ad hoc signature (`codesign --sign -`),
 * which says who made it to nobody: opening it still takes the steps the README gives.
 */
export async function buildSea(options: SeaOptions): Promise<SeaBuild> {
	const version = options.version ?? process.version;
	if (!canBuildSea(version)) {
		throw new Error(
			`an executable needs Node 25.5 or later (node --build-sea), and this is Node ${version}`,
		);
	}
	const platform = options.platform ?? process.platform;
	const target = seaTarget(platform, options.arch ?? process.arch);
	const run = options.run ?? show;
	const folder = resolve(options.folder);
	const file = join(folder, target.file);
	const configName = "sea-config.json";
	await writeFile(
		join(folder, configName),
		`${JSON.stringify(seaConfig(options.bundle, target.file), null, "\t")}\n`,
	);
	run(options.node ?? process.execPath, ["--build-sea", configName], folder);
	if (platform === "darwin")
		run("codesign", ["--sign", "-", target.file], folder);
	const sum = createHash("sha256")
		.update(await readFile(file))
		.digest("hex");
	await writeFile(`${file}.sha256`, sumLine(sum, target.file));
	return { file, sum, target };
}
