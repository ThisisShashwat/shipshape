import { termsIn } from "../../analyse/words.ts";
import {
	installStepsRequiredFor,
	installTriggerWords,
} from "../../catalogue/install-words.ts";
import type { Facts } from "../../model/facts.ts";
import type { ReadmeSummary } from "../../model/readme.ts";
import type { Check } from "../context.ts";
import { question } from "../question.ts";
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
	const evidence: [string, string][] = [
		["Triggers found", list(triggers, 3)],
		[
			"Matching README text found",
			steps.length > 0
				? `the README mentions: ${list(steps, 5)}`
				: (readme.missing ?? "none"),
		],
	];
	if (steps.length > 0) {
		return {
			kind: "met",
			summary: `Running the project takes special steps (${list(triggers, 2)}) and the README has words about them: check that they are step by step.`,
			evidence: evidence.map(([label, value]) => ({ label, value })),
		};
	}
	const required = requiredFor(facts);
	const summary = `Running the project takes special steps (${list(triggers, 2)}) and no steps for them were found in the README or on the game page.`;
	return required
		? question(
				"If running it needs special steps (an unsigned app, an emulator, flashing), are they written in the README or on the game page?",
				evidence,
			)
		: {
				kind: "borderline",
				summary: `${summary} For a desktop app the guidelines only suggest them.`,
				evidence: evidence.map(([label, value]) => ({ label, value })),
			};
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
