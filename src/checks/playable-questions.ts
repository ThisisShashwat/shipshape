import { findHostEntry } from "../analyse/host.ts";
import { protectionInHeaders } from "../analyse/protection.ts";
import {
	findSetupCommands,
	shellCommandLines,
} from "../analyse/readme-commands.ts";
import {
	type EffortTerms,
	effortTerms,
	featureItems,
} from "../analyse/terms.ts";
import { decodedPath, parseWebUrl } from "../analyse/url.ts";
import { termsIn } from "../analyse/words.ts";
import {
	algorithmWords,
	problemFileExtensions,
	problemFileName,
	problemFilesNeeded,
} from "../catalogue/algo-words.ts";
import { buildCommandPattern } from "../catalogue/effort-words.ts";
import { algorithmChallengeHosts } from "../catalogue/hosts.ts";
import { formNames } from "../catalogue/play-forms.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Fact } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { ReleaseAsset } from "../model/github.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { ProbeFacts } from "../model/playable.ts";
import type { ReadmeSummary } from "../model/readme.ts";
import type { UrlKind } from "../model/url.ts";
import type { Check } from "./context.ts";
import { isBuilt, releaseFilesOf } from "./playable-release.ts";
import { isOwnRepository, playableTarget, stepAside } from "./playable-url.ts";
import { counted, excerpt } from "./text.ts";

/** What the README gave, or why it gave nothing: a missing README and one that could not be read read differently. */
type Readme = {
	text: string;
	summary?: ReadmeSummary;
	/** Set when there is no text to read from. */
	missing?: string;
};

function readmeOf(facts: Facts): Readme {
	const readme = facts.readme;
	if (readme === undefined)
		return { text: "", missing: "the README was not read" };
	if (readme.ok) {
		return { text: readme.value.text, summary: readme.value.summary };
	}
	return {
		text: "",
		missing:
			readme.why.reason === "not-found"
				? "the repository has no README"
				: `the README could not be read (${whyText(readme.why)})`,
	};
}

const list = (items: readonly string[], most = 4): string =>
	items.length <= most
		? items.join("; ")
		: `${items.slice(0, most).join("; ")}; and ${items.length - most} more`;

/** The commands that set the project up and start it, without repeats. */
function quickStart(summary: ReadmeSummary | undefined): string[] {
	if (summary === undefined) return [];
	return [
		...new Set([
			...findSetupCommands(summary.codeBlocks),
			...summary.runCommands,
		]),
	];
}

function sizeText(bytes: number): string {
	if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
	if (bytes >= 1000) return `${Math.round(bytes / 1000)} kB`;
	return `${bytes} bytes`;
}

const termsText = (terms: readonly string[]) =>
	terms.length > 0 ? terms.join(", ") : "none mentioned";

const effortText = (terms: EffortTerms): string => {
	const found = [
		...(terms.accounts.length > 0
			? [`accounts: ${terms.accounts.join(", ")}`]
			: []),
		...(terms.keys.length > 0 ? [`keys: ${terms.keys.join(", ")}`] : []),
		...(terms.services.length > 0
			? [`services: ${terms.services.join(", ")}`]
			: []),
	];
	return found.length > 0 ? found.join("; ") : "none mentioned";
};

/** What the probe found, in a phrase, for evidence. */
function reachText(playable: Fact<ProbeFacts> | undefined): string {
	if (playable === undefined) return "not read";
	if (!playable.ok) return `could not be reached (${whyText(playable.why)})`;
	if (!playable.value.readable) {
		return "the site answered, but this browser could not read what it said";
	}
	const { status, timing, headers } = playable.value;
	const protection = protectionInHeaders(headers);
	const took = `first byte after ${(timing.firstByteMs / 1000).toFixed(1)} seconds`;
	return protection.length > 0
		? `status ${status}: a bot-protection page answered (${protection[0]}), so shipshape could not see the site itself`
		: `status ${status}, ${took}`;
}

const question = (
	summary: string,
	evidence: [string, string][],
	url?: { at: number; address: string },
): Outcome => ({
	kind: "needsPerson",
	summary,
	evidence: evidence.map(
		([label, value], position): Evidence =>
			url && position === url.at
				? { label, value, url: url.address }
				: { label, value },
	),
});

// PLAY-NOT-ALGO

/** A file named like a problem number: `0001-two-sum.py`, `problem12.cpp`, `day3.js`. */
function problemFiles(facts: Facts): string[] {
	const tree = facts.tree;
	if (!tree?.ok) return [];
	return tree.value.entries
		.filter((entry) => entry.type === "blob")
		.map((entry) => entry.path.split("/").at(-1) ?? "")
		.filter((name) => {
			const dot = name.lastIndexOf(".");
			if (dot < 1) return false;
			return (
				problemFileExtensions.includes(name.slice(dot + 1).toLowerCase()) &&
				problemFileName.test(name.slice(0, dot))
			);
		});
}

function algorithmSite(address: string): string | undefined {
	const parsed = parseWebUrl(address);
	if (!parsed.ok) return undefined;
	return findHostEntry(
		{ host: parsed.value.host, path: decodedPath(parsed.value.url) },
		algorithmChallengeHosts,
	)?.label;
}

const playNotAlgo: Check = ({ facts }) => {
	const site =
		algorithmSite(facts.submission.playableUrl) ??
		algorithmSite(facts.submission.codeUrl);
	if (site !== undefined) {
		return {
			kind: "notMet",
			summary: `A link of the submission is on ${site}: solutions to practice problems are not a project.`,
			evidence: [
				{ label: "Playable URL", value: excerpt(facts.submission.playableUrl) },
				{ label: "Code URL", value: excerpt(facts.submission.codeUrl) },
			],
		};
	}
	const name = facts.code.ok ? facts.code.value.name : "";
	const title = readmeOf(facts).summary?.title ?? "";
	const files = problemFiles(facts);
	const named = [
		...termsIn(name, algorithmWords),
		...termsIn(title, algorithmWords),
	];
	const filesLookLike = files.length >= problemFilesNeeded;
	const evidence: [string, string][] = [
		["Repository name", name || "unknown"],
		["README title", title || "none"],
		[
			"File names that look like problem numbers",
			files.length === 0
				? "none"
				: `${counted(files.length, "file")}, such as ${files.slice(0, 3).join(", ")}`,
		],
	];
	if (named.length === 0 && !filesLookLike) {
		const unread =
			!facts.repo?.ok && !facts.readme?.ok && !facts.tree?.ok
				? " (the repository could not be read, so only its address was looked at)"
				: "";
		return {
			kind: "met",
			summary: `Nothing suggests a set of practice-problem solutions${unread}.`,
			evidence: evidence.map(([label, value]) => ({ label, value })),
		};
	}
	const why = [
		...(named.length > 0
			? [`the name or title says "${named.join('", "')}"`]
			: []),
		...(filesLookLike
			? [`${counted(files.length, "file")} are named like problem numbers`]
			: []),
	];
	return question(
		`Is this a real project, and not LeetCode, competitive programming or algorithm challenge solutions? (${why.join(", and ")}.)`,
		evidence,
	);
};

// PLAY-NO-BUILD

function runPath(readme: Readme): string {
	if (readme.summary === undefined) return readme.missing ?? "not read";
	const run = readme.summary.runCommands;
	const builds = shellCommandLines(readme.summary.codeBlocks).filter((line) =>
		buildCommandPattern.test(line),
	);
	const parts = [
		...(run.length > 0 ? [`run: ${list(run, 3)}`] : []),
		...(builds.length > 0 ? [`build: ${list([...new Set(builds)], 3)}`] : []),
	];
	return parts.length > 0
		? parts.join("; ")
		: "no run or build command found in the README";
}

function builtFiles(kind: UrlKind, assets: ReleaseAsset[]): string {
	const built = assets.filter(isBuilt);
	if (built.length === 0) {
		return kind === "release"
			? "the release has no built file"
			: "no built release file found";
	}
	return `built release files: ${list(built.map((asset) => asset.name))}`;
}

const playNoBuild: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const releases = facts.releases?.ok ? facts.releases.value : undefined;
	const files = releases ? releaseFilesOf(link, releases) : undefined;
	if (isOwnRepository(facts, web)) {
		return {
			kind: "notMet",
			summary:
				"The Playable URL is the repository: the only way to try the project from it is to build it from source.",
			evidence: [
				{ label: "Playable URL", value: excerpt(facts.submission.playableUrl) },
			],
		};
	}
	if (link.kind === "release" && files && !files.assets.some(isBuilt)) {
		return {
			kind: "notMet",
			summary: `The release ${files.tag} has no built file, so the only way to try the project is to build it from source.`,
			evidence: [
				{ label: "Playable URL", value: excerpt(facts.submission.playableUrl) },
				{
					label: "Release files",
					value: files.assets.map((a) => a.name).join(", ") || "none",
				},
			],
		};
	}
	const found = [
		`the link is ${formNames[link.kind]}`,
		...(files ? [builtFiles(link.kind, files.assets)] : []),
	];
	return question(
		"Can the project be experienced without building it from source?",
		[
			["The README's run path", runPath(readmeOf(facts))],
			["Any release, package or hosted version found", found.join("; ")],
		],
	);
};

// PLAY-NO-TECH

const howItOpens: Record<UrlKind, string> = {
	hosted: "opens from a link",
	store: "opens from a store page",
	"test-release": "opens from a test-release link",
	invite: "adds a bot from a link",
	release: "needs a download",
	package: "needs a terminal to install",
	repo: "no way to try it from the link",
	video: "a video, not the project",
	notebook: "needs a notebook tool",
	unknown: "unclear",
};

const playNoTech: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const readme = readmeOf(facts);
	const commands = quickStart(readme.summary);
	return question(
		"Could someone without technical knowledge experience the project from the link?",
		[
			[
				"Form of the link",
				`${formNames[target.link.kind]}: ${howItOpens[target.link.kind]}`,
			],
			[
				"Quick-start command count",
				readme.summary
					? commands.length === 0
						? "none found in the README"
						: `${counted(commands.length, "command")} (${list(commands, 3)})`
					: (readme.missing ?? "not read"),
			],
			[
				"Accounts and keys needed",
				readme.missing ? readme.missing : effortText(effortTerms(readme.text)),
			],
		],
	);
};

// PLAY-SETUP-TIME

const playSetupTime: Check = ({ facts }) => {
	const target = playableTarget(facts);
	const readme = readmeOf(facts);
	const terms = effortTerms(readme.text);
	const commands = quickStart(readme.summary);
	const releases = facts.releases;
	const link = target.kind === "web" ? target.link : undefined;
	let sizes = "release files were not read";
	if (releases?.ok) {
		const files = link
			? releaseFilesOf(link, releases.value)
			: releaseFilesOf({ kind: "hosted", host: "", ids: {} }, releases.value);
		const built = files?.assets.filter(isBuilt) ?? [];
		sizes =
			built.length > 0
				? list(built.map((asset) => `${asset.name} ${sizeText(asset.size)}`))
				: "no built release file";
	} else if (releases && !releases.ok) {
		sizes = `release files could not be read (${whyText(releases.why)})`;
	}
	return question("Does it take less than 2 minutes to get going?", [
		[
			"Quick start",
			readme.summary
				? commands.length === 0
					? "no commands found in the README"
					: list(commands, 5)
				: (readme.missing ?? "not read"),
		],
		["Accounts", readme.missing ? readme.missing : termsText(terms.accounts)],
		["Keys", readme.missing ? readme.missing : termsText(terms.keys)],
		["File sizes", sizes],
	]);
};

// PLAY-WORKS

const playWorks: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const readme = readmeOf(facts);
	const features = featureItems(readme.text);
	const opening = readme.summary?.firstParagraph;
	return question(
		"When you try it, does the main thing the project is meant to do work?",
		[
			["A link to open it", target.web.url.href],
			["The reachability result", reachText(facts.playable)],
			[
				"The README feature list",
				features.length > 0
					? list(features.map(excerpt), 6)
					: opening
						? `no feature list; the README opens with: ${excerpt(opening)}`
						: (readme.missing ?? "no feature list found in the README"),
			],
		],
		{ at: 0, address: target.web.url.href },
	);
};

export const playableQuestionChecks: Record<string, Check> = {
	"PLAY-NOT-ALGO": playNotAlgo,
	"PLAY-NO-BUILD": playNoBuild,
	"PLAY-NO-TECH": playNoTech,
	"PLAY-SETUP-TIME": playSetupTime,
	"PLAY-WORKS": playWorks,
};
