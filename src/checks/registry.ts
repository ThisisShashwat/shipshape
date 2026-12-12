import type { ProjectType } from "../model/project-type.ts";
import { codeChecks } from "./code.ts";
import type { Check } from "./context.ts";
import { descriptionChecks } from "./description.ts";
import { duplicateChecks } from "./duplicates.ts";
import { eligibilityChecks } from "./eligibility.ts";
import { eligibilityFormatChecks } from "./eligibility-format.ts";
import { fieldChecks } from "./field.ts";
import { historyChecks } from "./history.ts";
import { licenseChecks } from "./license.ts";
import { playableLinkChecks } from "./playable-link.ts";
import { playableProbeChecks } from "./playable-probe.ts";
import { playableQuestionChecks } from "./playable-questions.ts";
import { playableReleaseChecks } from "./playable-release.ts";
import { readmeChecks } from "./readme.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import { readmeLinkChecks } from "./readme-links.ts";
import { reproducibilityChecks } from "./reproducibility.ts";
import { screenshotChecks } from "./screenshot.ts";
import { screenshotQuestionChecks } from "./screenshot-represents.ts";
import { type CheckGroup, checkGroups } from "./types/index.ts";
import { webChecks } from "./types/web.ts";
import { videoHostChecks } from "./video-hosts.ts";

/**
 * The checks every project may need, by the id of their rule. The checks written for particular
 * project types are in the groups of `types/index.ts`, which are loaded when a project needs them.
 */
export const coreChecks: Readonly<Record<string, Check>> = {
	...fieldChecks,
	...descriptionChecks,
	...duplicateChecks,
	...eligibilityChecks,
	...eligibilityFormatChecks,
	...codeChecks,
	...historyChecks,
	...licenseChecks,
	...playableLinkChecks,
	...playableProbeChecks,
	...playableQuestionChecks,
	...playableReleaseChecks,
	...readmeChecks,
	...readmeHowtoChecks,
	...readmeLinkChecks,
	...reproducibilityChecks,
	...screenshotChecks,
	...screenshotQuestionChecks,
	...videoHostChecks,
	...webChecks,
};

/** The groups with a rule that applies to a project of these types. */
export function groupsFor(types: readonly ProjectType[]): CheckGroup[] {
	return checkGroups.filter((group) =>
		group.types.some((type) => types.includes(type)),
	);
}

/**
 * Fetch the groups of checks a project of these types needs (each once, and in parallel), and give
 * every check that can decide a rule for it. A group that cannot be fetched is an `EngineLoadError`.
 */
export async function loadChecks(
	types: readonly ProjectType[],
): Promise<ReadonlyMap<string, Check>> {
	await Promise.all(groupsFor(types).map((group) => group.load()));
	return loadedChecks(types);
}

/**
 * The checks of the groups already loaded for a project of these types, with the core ones. It
 * throws when a group it needs has not been loaded, which is a mistake in the caller: a missing
 * check must never pass as a rule that was decided (or as one that does not apply).
 */
export function loadedChecks(
	types: readonly ProjectType[],
): ReadonlyMap<string, Check> {
	const groups = groupsFor(types).map((group) => {
		const loaded = group.loaded();
		if (loaded === undefined) {
			throw new Error(
				`The ${group.id} checks have not been loaded: call loadChecks first`,
			);
		}
		return loaded;
	});
	return new Map([coreChecks, ...groups].flatMap(Object.entries));
}
