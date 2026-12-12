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
import { typeChecks } from "./types/index.ts";
import { videoHostChecks } from "./video-hosts.ts";

/** Every check by the id of its rule. Each area adds its own record here as it is written. */
export const checks: ReadonlyMap<string, Check> = new Map(
	Object.entries({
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
		...typeChecks,
		...videoHostChecks,
	}),
);
