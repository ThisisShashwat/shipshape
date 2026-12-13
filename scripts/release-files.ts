// What a release holds, and the check that a folder holds exactly that. The release workflow puts the
// artifacts of its jobs together in one folder and runs `node scripts/check-release-files.ts <folder>`
// before it creates the release (and on a dry run, where nothing is created), because a release
// page that lacks a file or holds a sum that names another file cannot be repaired: a tag is not moved.
import { seaTarget, sumLine } from "./sea.ts";

/** The executables the release builds: the platform and processor of each (the matrix of `release.yml`). */
const builds = [
	["linux", "x64"],
	["win32", "x64"],
	["darwin", "arm64"],
] as const;

/** The files of a release that are programs: the bundle and one executable for each system. */
export const programs = [
	"shipshape.mjs",
	...builds.map(([platform, arch]) => seaTarget(platform, arch).file),
];

/** Every file of a release: each program and its `.sha256`. */
export const releaseFiles = programs.flatMap((file) => [
	file,
	`${file}.sha256`,
]);

/** What is wrong with the names in a folder: every missing file and every file that should not be there. */
export function nameProblems(names: string[]): string[] {
	const found = new Set(names);
	const expected = new Set(releaseFiles);
	return [
		...releaseFiles
			.filter((name) => !found.has(name))
			.map((name) => `missing: ${name}`),
		...names
			.filter((name) => !expected.has(name))
			.map((name) => `not part of a release: ${name}`),
	];
}

/**
 * Whether a sum file is one line in the form `sha256sum --check` reads that names the program it
 * sits beside. `--check` alone would pass a sum file that names some other file.
 */
export function sumIsFor(program: string, text: string): boolean {
	return (
		/^[0-9a-f]{64}$/.test(text.slice(0, 64)) &&
		text === sumLine(text.slice(0, 64), program)
	);
}
