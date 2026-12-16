import { declaredPackages } from "../analyse/dependencies.ts";
import { matchingPaths } from "../analyse/glob.ts";
import { isIgnoredPath } from "../analyse/tree.ts";
import type { Source } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
import { hostName } from "./host-name.ts";
import { listed, sizeText } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

type Of<K extends Predicate["kind"]> = Extract<Predicate, { kind: K }>;

type Files = {
	files: { path: string; size: number }[];
	/** The host cut the list: a file may be in the part that was not read. */
	truncated: boolean;
	/** The host's name, for the note that says so. */
	host: string;
	source: Source;
};

/**
 * The patterns as a phrase: `a or b` for a few, the first three and a count for many (a rule can rule
 * out a dozen file names). Patterns that all start with a slash name files at the top only, which the
 * phrase says in place of the slashes.
 */
function namesOf(globs: readonly string[]): string {
	const atTheTop = globs.every((glob) => glob.startsWith("/"));
	const names = atTheTop ? globs.map((glob) => glob.slice(1)) : globs;
	const phrase = names.length <= 3 ? names.join(" or ") : listed(names, 3);
	return atTheTop ? `${phrase} at the top` : phrase;
}

const cutNote = (host: string) =>
	` (${host} cut the list of files, so one may be in the part that was not read.)`;

/** KiCad keeps a zip of the project at every save in a folder named `<project>-backups`: what it holds is not the project's own output (no Gerbers, no model). */
const inBackups = (path: string): boolean => /(^|\/)[^/]*-backups\//.test(path);

/** The files of the repository, without folders, submodules, other people's code or KiCad's backups, or the outcome that ends the rule. */
function filesOf(facts: Facts): Files | { stop: Outcome } {
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return { stop: unreadable("The list of files", tree) };
	return {
		files: tree.value.entries
			.filter(
				(entry) =>
					entry.type === "blob" &&
					!isIgnoredPath(entry.path) &&
					!inBackups(entry.path),
			)
			.map((entry) => ({ path: entry.path, size: entry.size ?? 0 })),
		truncated: tree.value.truncated,
		host: hostName(facts),
		source: tree.source,
	};
}

const evidenceOf = (
	looked: string,
	found: string,
	source: Source,
): Evidence[] => [
	{ label: "Looked for", value: looked, url: source.url, source },
	{ label: "Found", value: found },
];

export function filesPresent(
	{ globs }: Of<"filesPresent">,
	facts: Facts,
): Outcome {
	const read = filesOf(facts);
	if ("stop" in read) return read.stop;
	const found = matchingPaths(
		globs,
		read.files.map(({ path }) => path),
	);
	const evidence = evidenceOf(globs.join(", "), listed(found), read.source);
	if (found.length > 0) {
		return {
			kind: "met",
			summary: `The repository has ${listed(found, 3)}.`,
			evidence,
		};
	}
	const summary = `The repository has no file named ${namesOf(globs)}.`;
	return read.truncated
		? { kind: "borderline", summary: summary + cutNote(read.host), evidence }
		: { kind: "notMet", summary, evidence };
}

export function filesAbsent(
	{ globs }: Of<"filesAbsent">,
	facts: Facts,
): Outcome {
	const read = filesOf(facts);
	if ("stop" in read) return read.stop;
	const found = matchingPaths(
		globs,
		read.files.map(({ path }) => path),
	);
	const evidence = evidenceOf(globs.join(", "), listed(found), read.source);
	if (found.length > 0) {
		return {
			kind: "notMet",
			summary: `The repository has ${listed(found, 3)}, which the program does not allow.`,
			evidence,
		};
	}
	const summary = `The repository has no file named ${namesOf(globs)}.`;
	return read.truncated
		? { kind: "borderline", summary: summary + cutNote(read.host), evidence }
		: { kind: "met", summary, evidence };
}

/** A kilobyte is 1,000 bytes or 1,024: a total between the two is a warning, not a failure. */
export function sizeAtMostKb(
	{ kb, among }: Of<"sizeAtMostKb">,
	facts: Facts,
): Outcome {
	const read = filesOf(facts);
	if ("stop" in read) return read.stop;
	const paths = new Set(
		matchingPaths(
			among,
			read.files.map(({ path }) => path),
		),
	);
	const counted = read.files.filter(({ path }) => paths.has(path));
	const bytes = counted.reduce((sum, { size }) => sum + size, 0);
	const largest = [...counted]
		.sort((a, b) => b.size - a.size)
		.slice(0, 3)
		.map(({ path, size }) => `${path} (${sizeText(size)})`);
	const evidence: Evidence[] = [
		{
			label: "Size of the files",
			value: `${bytes} bytes in ${counted.length} ${counted.length === 1 ? "file" : "files"}, as they sit in the repository (the limit is ${kb} kB)`,
			url: read.source.url,
			source: read.source,
		},
		{ label: "Counted", value: among.join(", ") },
		{ label: "Largest", value: listed(largest) },
	];
	if (bytes > kb * 1024) {
		return {
			kind: "notMet",
			summary: `The files add up to ${bytes} bytes, over the limit of ${kb} kB.`,
			evidence,
		};
	}
	if (bytes > kb * 1000) {
		return {
			kind: "borderline",
			summary: `The files add up to ${bytes} bytes: under ${kb * 1024} (a kilobyte of 1,024 bytes) and over ${kb * 1000} (one of 1,000), so whether it is within ${kb} kB depends on which the program means.`,
			evidence,
		};
	}
	if (read.truncated) {
		return {
			kind: "borderline",
			summary: `The files shipshape could read add up to ${bytes} bytes, within the limit of ${kb} kB.${cutNote(read.host)}`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The files add up to ${bytes} bytes, within the limit of ${kb} kB.`,
		evidence,
	};
}

/** `react` is that package, `@tailwindcss/*` every package of the scope. */
function packageMatches(pattern: string, name: string): boolean {
	return pattern.endsWith("*")
		? name.startsWith(pattern.slice(0, -1))
		: name === pattern;
}

function declaredBy(facts: Facts):
	| {
			names: string[];
			source: Source;
	  }
	| { stop: Outcome } {
	const files = gathered(facts.files, "The package files");
	if (!files.ok) return { stop: unreadable("The package files", files) };
	return { names: declaredPackages(files.value), source: files.source };
}

const declaredEvidence = (
	looked: readonly string[],
	names: readonly string[],
	source: Source,
): Evidence[] => [
	{ label: "Looked for", value: looked.join(", "), url: source.url, source },
	{ label: "Packages declared", value: listed(names, 8) },
];

export function dependenciesPresent(
	{ names }: Of<"dependenciesPresent">,
	facts: Facts,
): Outcome {
	const read = declaredBy(facts);
	if ("stop" in read) return read.stop;
	const found = read.names.filter((name) =>
		names.some((pattern) => packageMatches(pattern, name)),
	);
	const evidence = declaredEvidence(names, read.names, read.source);
	if (found.length > 0) {
		return {
			kind: "met",
			summary: `The project declares ${listed(found, 3)}.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `The package.json and requirements.txt files shipshape read do not declare ${names.join(" or ")}.`,
		evidence,
	};
}

export function dependenciesAbsent(
	{ names }: Of<"dependenciesAbsent">,
	facts: Facts,
): Outcome {
	const read = declaredBy(facts);
	if ("stop" in read) return read.stop;
	const found = read.names.filter((name) =>
		names.some((pattern) => packageMatches(pattern, name)),
	);
	const evidence = declaredEvidence(names, read.names, read.source);
	if (found.length > 0) {
		return {
			kind: "notMet",
			summary: `The project declares ${listed(found, 3)}, which the program does not allow.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary:
			read.names.length === 0
				? "The repository declares no packages in a package.json or requirements.txt."
				: `None of the ${read.names.length} packages the project declares is one the program names.`,
		evidence,
	};
}
