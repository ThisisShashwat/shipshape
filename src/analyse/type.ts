import {
	absorbs,
	highScore,
	minimumScore,
	type SignalRule,
	type SignalTest,
	secondaryMinimum,
	secondaryShare,
	typeSignals,
} from "../catalogue/type-signals.ts";
import type { DetectionConfidence, TypeDetection } from "../model/detection.ts";
import type {
	FileTexts,
	ReleaseFacts,
	RepoFacts,
	TreeFacts,
} from "../model/github.ts";
import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { ReadmeSummary } from "../model/readme.ts";
import type { UrlClass } from "../model/url.ts";
import { packageJsonNames } from "./dependencies.ts";
import { folderHoldsAll, folderNames } from "./folders.ts";
import { hostMatches } from "./host.ts";
import { ownReleaseFile } from "./release-link.ts";
import { runsOwnScript } from "./script-command.ts";
import { isIgnoredPath } from "./tree.ts";
import { termsIn } from "./words.ts";

/** What detection may look at. Every fact is optional: an unread one adds no signal. */
export type DetectInput = {
	/** The number of the pull request, when the Code URL is one. */
	pull?: number;
	playable: UrlClass;
	repo?: RepoFacts;
	tree?: TreeFacts;
	/** Bytes of code per language, as GitHub names them. */
	languages?: Record<string, number>;
	readmeText?: string;
	readme?: ReadmeSummary;
	/** The text of the package manifests read after the tree. */
	files?: FileTexts;
	releases?: ReleaseFacts;
};

type Evidence = {
	input: DetectInput;
	paths: string[];
	/** The file names of each folder, in lower case. */
	folders: string[][];
	manifests: { path: string; text: string }[];
	dependencies: ReadonlySet<string>;
	/** The packages of the `package.json` files. */
	npmPackages: ReadonlySet<string>;
	readmeText: string;
	readmeIntro: string;
	/** The README's title, tagline and opening paragraph, without its headings. */
	readmeOpening: string;
	topics: ReadonlySet<string>;
	assets: string[];
	/** The files the README's links take from the project's own releases. */
	releaseFiles: string[];
	languages: ReadonlySet<string>;
	usageFlags: boolean;
	scriptCommand: boolean;
};

const languageShare = 0.15;
/** A command with flags whose program is not one of the usual runners. */
const flaggedCommand =
	/^(?!(?:npm|npx|yarn|pnpm|bun|node|python3?|py|uv|pip|docker|podman|cargo|go|dotnet|java|make|ruby|php|flask|streamlit|uvicorn|ng|expo|flutter|\.|\/))\S+\s+--?[a-z]/i;

/**
 * A Go module path (`github.com/spf13/cobra`, `github.com/urfave/cli/v2`) also names its package
 * by its last part and by the last two, since the signal lists name packages (`cobra`), not paths.
 */
function modulePathNames(token: string): string[] {
	if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+\//.test(token)) return [];
	const parts = token.replace(/\/v\d+$/, "").split("/");
	return [parts.at(-1) ?? "", parts.slice(-2).join("/")];
}

const isPackageJson = (path: string): boolean =>
	path.toLowerCase().endsWith("package.json");

/**
 * The names a manifest holds, word by word: every word of a manifest that is not JSON. A JSON file
 * that is no `package.json` (a browser extension's `manifest.json`, a list of sounds that is
 * also called `manifest.json`) holds data, not dependencies: its words are no package names.
 */
function dependencyNames(path: string, text: string): string[] {
	if (isPackageJson(path) || path.toLowerCase().endsWith(".json")) return [];
	const words = text.toLowerCase().match(/[a-z0-9_.@/-]+/g) ?? [];
	return words.flatMap((word) => [word, ...modulePathNames(word)]);
}

/** The packages that the `package.json` files among the manifests list. */
function npmPackagesOf(manifests: Evidence["manifests"]): Set<string> {
	return new Set(
		manifests.flatMap(({ path, text }) =>
			isPackageJson(path) ? packageJsonNames(text) : [],
		),
	);
}

function readManifests(files: FileTexts | undefined): Evidence["manifests"] {
	return Object.entries(files ?? {}).flatMap(([path, file]) =>
		file.ok ? [{ path, text: file.text }] : [],
	);
}

function languagesOver(languages: Record<string, number> | undefined) {
	const entries = Object.entries(languages ?? {});
	const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
	return new Set(
		entries
			.filter(([, bytes]) => total > 0 && bytes / total >= languageShare)
			.map(([name]) => name),
	);
}

/** What the README says the project is, in its title, tagline and opening paragraph. */
function openingOf(readme: ReadmeSummary | undefined): string {
	return [readme?.title, readme?.tagline, readme?.firstParagraph]
		.filter(Boolean)
		.join("\n");
}

/** The opening and the headings: what the README says the project is and what it names in passing. */
function introOf(readme: ReadmeSummary | undefined): string {
	return [
		openingOf(readme),
		...(readme?.headings ?? []).map((heading) => heading.text),
	]
		.filter(Boolean)
		.join("\n");
}

/** The commands the README gives for starting the project, in code blocks and in its text. */
function runCommandsOf(readme: ReadmeSummary | undefined): string[] {
	return [
		...(readme?.runCommands ?? []),
		...(readme?.inlineCommands.run ?? []),
	];
}

function releaseFilesOf(input: DetectInput): string[] {
	const fullName = input.repo?.fullName;
	if (fullName === undefined) return [];
	return (input.readme?.links ?? []).flatMap(
		({ url }) => ownReleaseFile(url, fullName) ?? [],
	);
}

function prepare(input: DetectInput): Evidence {
	const manifests = readManifests(input.files);
	const paths = (input.tree?.entries ?? [])
		.filter((entry) => !isIgnoredPath(entry.path))
		.map((entry) => entry.path.toLowerCase());
	return {
		input,
		paths,
		folders: folderNames(paths),
		manifests,
		dependencies: new Set(
			manifests.flatMap(({ path, text }) => dependencyNames(path, text)),
		),
		npmPackages: npmPackagesOf(manifests),
		readmeText: input.readmeText ?? "",
		readmeIntro: introOf(input.readme),
		readmeOpening: openingOf(input.readme),
		topics: new Set(
			(input.repo?.topics ?? []).map((topic) => topic.toLowerCase()),
		),
		assets: (input.releases?.releases ?? []).flatMap((release) =>
			release.assets.map((asset) => asset.name.toLowerCase()),
		),
		releaseFiles: releaseFilesOf(input),
		languages: languagesOver(input.languages),
		usageFlags: (input.readme?.runCommands ?? []).some((line) =>
			flaggedCommand.test(line),
		),
		scriptCommand: runsOwnScript(runCommandsOf(input.readme), paths),
	};
}

function hostIs(host: string, base: string): boolean {
	return hostMatches(host, base) || hostMatches(host, `*.${base}`);
}

function fires(test: SignalTest, e: Evidence): boolean {
	if ("all" in test) return test.all.every((part) => fires(part, e));
	if ("any" in test) return test.any.some((part) => fires(part, e));
	if ("not" in test) return !fires(test.not, e);
	if ("path" in test) return e.paths.some((path) => test.path.test(path));
	if ("noPath" in test) return !e.paths.some((path) => test.noPath.test(path));
	if ("pathCount" in test) {
		const { path, atLeast } = test.pathCount;
		return e.paths.filter((found) => path.test(found)).length >= atLeast;
	}
	if ("together" in test) return folderHoldsAll(e.folders, test.together);
	if ("dependency" in test) {
		return test.dependency.some((name) =>
			e.dependencies.has(name.toLowerCase()),
		);
	}
	if ("npm" in test) {
		return test.npm.some((name) => e.npmPackages.has(name.toLowerCase()));
	}
	if ("manifestText" in test) {
		const { file, contains } = test.manifestText;
		return e.manifests.some(
			(manifest) =>
				file.test(manifest.path.toLowerCase()) && contains.test(manifest.text),
		);
	}
	if ("readme" in test) return termsIn(e.readmeText, test.readme).length > 0;
	if ("readmePattern" in test) return test.readmePattern.test(e.readmeText);
	if ("readmeIntro" in test)
		return termsIn(e.readmeIntro, test.readmeIntro).length > 0;
	if ("openingPattern" in test)
		return test.openingPattern.test(e.readmeOpening);
	if ("topic" in test) return test.topic.some((topic) => e.topics.has(topic));
	if ("host" in test) return hostIs(e.input.playable.host, test.host);
	if ("service" in test) {
		return test.service.includes(e.input.playable.service ?? "");
	}
	if ("urlKind" in test) return e.input.playable.kind === test.urlKind;
	if ("asset" in test) return e.assets.some((name) => test.asset.test(name));
	if ("releaseLink" in test) {
		return e.releaseFiles.some((name) => test.releaseLink.test(name));
	}
	if ("language" in test) {
		return test.language.some((name) => e.languages.has(name));
	}
	if ("pull" in test) return e.input.pull !== undefined;
	if ("scriptCommand" in test) return e.scriptCommand;
	return e.usageFlags;
}

function totals(
	signals: readonly { type: ProjectType; points: number }[],
): Partial<Record<ProjectType, number>> {
	const scores: Partial<Record<ProjectType, number>> = {};
	for (const { type, points } of signals) {
		scores[type] = (scores[type] ?? 0) + points;
	}
	return scores;
}

/** The types that score enough, best first, without the ones another detected type makes redundant. */
function choose(scores: Partial<Record<ProjectType, number>>): ProjectType[] {
	const ranked = projectTypes
		.map((type) => ({ type, score: scores[type] ?? 0 }))
		.filter(({ score }) => score >= minimumScore)
		.sort((a, b) => b.score - a.score);
	const best = ranked[0]?.score ?? 0;
	const kept = ranked
		.filter(
			({ score }, place) =>
				place === 0 ||
				(score >= best * secondaryShare && score >= secondaryMinimum),
		)
		.map(({ type }) => type);
	const redundant = new Set(kept.flatMap((type) => absorbs[type] ?? []));
	return kept.filter((type) => !redundant.has(type));
}

function confidenceOf(
	types: readonly ProjectType[],
	scores: Partial<Record<ProjectType, number>>,
): DetectionConfidence {
	const best = types[0] ? (scores[types[0]] ?? 0) : 0;
	if (types.length === 0) return "low";
	if (types.length === 1) return best >= highScore ? "high" : "medium";
	return best >= highScore ? "medium" : "low";
}

/**
 * What kind of project this is, from the files, manifests, README, topics, languages, release
 * files and Playable URL: every signal that fired with its points, the types that scored enough
 * and how sure that is. Nothing detected is an empty list with low confidence, and the person is
 * then asked. A person's own choice always replaces the detection.
 */
export function detectType(input: DetectInput): TypeDetection {
	const evidence = prepare(input);
	const firing = typeSignals.filter((rule) => fires(rule.test, evidence));
	// The signs that only settle a project nothing else typed count when the others found no type.
	const settled = score(firing.filter(({ fallback }) => !fallback));
	const { signals, scores, types } =
		settled.types.length > 0 ? settled : score(firing);
	return { types, scores, signals, confidence: confidenceOf(types, scores) };
}

function score(fired: readonly SignalRule[]) {
	const found = fired.map(({ type, points, why }) => ({ type, points, why }));
	// A sign against a type only counts, and only shows, when something argued for that type.
	const supported = totals(found.filter(({ points }) => points > 0));
	const signals = found.filter(
		({ type, points }) => points > 0 || (supported[type] ?? 0) > 0,
	);
	const scores = totals(signals);
	return { signals, scores, types: choose(scores) };
}
