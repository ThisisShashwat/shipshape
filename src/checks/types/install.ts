import { termsIn } from "../../analyse/words.ts";
import {
	installStepsRequiredFor,
	installTriggerWords,
} from "../../catalogue/install-words.ts";
import { mentionTerms } from "../../catalogue/readme-words.ts";
import type { Facts } from "../../model/facts.ts";
import type { ReadmeSummary } from "../../model/readme.ts";
import type { Check } from "../context.ts";
import { question } from "../question.ts";
import { unreadableLanguageOf } from "../readme-language.ts";
import { list, readmeOf } from "../readme-text.ts";
import { type Build, buildsOf, readReleaseFiles } from "./builds.ts";

/** What in the release files means running the project takes special steps. */
function assetTriggers(builds: readonly Build[]): string[] {
	return builds.flatMap((build) => {
		if (build.kind === "mobile-package") {
			return [`a file to sideload (${build.name})`];
		}
		if (
			(build.kind === "installer" || build.kind === "executable") &&
			(build.platform === "windows" || build.platform === "macos")
		) {
			return [`an unsigned installer or app (${build.name})`];
		}
		if (
			build.kind === "rom" ||
			build.kind === "firmware" ||
			build.kind === "disk-image"
		) {
			return [`a ROM, firmware or disk image (${build.name})`];
		}
		return [];
	});
}

/** The README's words about opening an unsigned app, sideloading, an emulator or flashing: the steps. */
function matchingSteps(summary: ReadmeSummary | undefined): string[] {
	if (summary === undefined) return [];
	const { unsigned, sideload, emulator, flashing } = summary.mentions;
	return [...unsigned, ...sideload, ...emulator, ...flashing];
}

const stepTerms = [
	...mentionTerms.unsigned,
	...mentionTerms.sideload,
	...mentionTerms.emulator,
	...mentionTerms.flashing,
];

/**
 * The same words in the game's description on its itch.io page, where a game's install notes often
 * are; nothing when the Playable URL's page was not read or is not an itch.io game page (a page
 * that was read and says nothing gives an empty list).
 */
function descriptionSteps(facts: Facts): string[] | undefined {
	const itch = facts.page?.ok ? facts.page.value.itch : undefined;
	return itch === undefined ? undefined : termsIn(itch.description, stepTerms);
}

/** What the evidence says was found, and where: the README, the itch.io description, or neither. */
function matchingText(
	readme: { steps: string[]; missing: string | undefined },
	itchSteps: string[] | undefined,
): string {
	const found = [
		...(readme.steps.length > 0
			? [`the README mentions: ${list(readme.steps, 5)}`]
			: []),
		...(itchSteps !== undefined && itchSteps.length > 0
			? [`the itch.io description mentions: ${list(itchSteps, 5)}`]
			: []),
	];
	if (found.length > 0) return found.join(", and ");
	const none = readme.missing ?? "none";
	return itchSteps === undefined
		? none
		: `${none}; nothing in the itch.io description either`;
}

const installSteps: Check = ({ facts }) => {
	const read = readReleaseFiles(facts);
	if ("stop" in read) return read.stop;
	const readme = readmeOf(facts);
	const triggers = [
		...assetTriggers(buildsOf(read.files?.assets ?? [])),
		...termsIn(readme.text, installTriggerWords).map(
			(term) => `the README mentions "${term}"`,
		),
	];
	if (triggers.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"Nothing in the release files or the README means running the project needs special steps.",
		};
	}
	const steps = [...new Set(matchingSteps(readme.summary))];
	const itchSteps = descriptionSteps(facts);
	const evidence: [string, string][] = [
		["Triggers found", list(triggers, 3)],
		[
			"Matching text found",
			matchingText({ steps, missing: readme.missing }, itchSteps),
		],
	];
	if (steps.length > 0 || (itchSteps?.length ?? 0) > 0) {
		const where = steps.length > 0 ? "README" : "itch.io description";
		return {
			kind: "met",
			summary: `Running the project takes special steps (${list(triggers, 2)}) and the ${where} has words about them: check that they are step by step.`,
			evidence: evidence.map(([label, value]) => ({ label, value })),
		};
	}
	const required = requiredFor(facts);
	const summary = `Running the project takes special steps (${list(triggers, 2)}) and no steps for them were found in the README or on the game page.`;
	if (required) {
		return question(
			"If running it needs special steps (an unsigned app, an emulator, flashing), are they written in the README or on the game page?",
			evidence,
		);
	}
	const shown = evidence.map(([label, value]) => ({ label, value }));
	// The step words are English: a README in another language may give them in its own.
	return (
		unreadableLanguageOf(
			facts,
			"words about the special steps (an unsigned app, an emulator, flashing)",
			shown,
		) ?? {
			kind: "borderline",
			summary: `${summary} For a desktop app the guidelines only suggest them.`,
			evidence: shown,
		}
	);
};

/** Required when any of the project's types needs the steps; a desktop app alone only warns. */
function requiredFor(facts: Facts): boolean {
	return facts.types.chosen.some((type) =>
		(installStepsRequiredFor as readonly string[]).includes(type),
	);
}

export const installChecks: Record<string, Check> = {
	"INSTALL-STEPS": installSteps,
};
