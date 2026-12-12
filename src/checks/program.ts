import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
import {
	dependenciesAbsent,
	dependenciesPresent,
	filesAbsent,
	filesPresent,
	sizeAtMostKb,
} from "./program-files.ts";
import { hostIn, hostNotIn } from "./program-link.ts";
import {
	readmeImagesAtLeast,
	readmeMentions,
	readmeSection,
} from "./program-readme.ts";
import { languagesWithin, topicsAtLeast } from "./program-repository.ts";

/**
 * What one predicate of a program's rule finds in the facts. Like a check, it only looks: it never
 * fetches, and it does not know the rule's level.
 */
export function evaluate(predicate: Predicate, facts: Facts): Outcome {
	switch (predicate.kind) {
		case "languagesWithin":
			return languagesWithin(predicate, facts);
		case "filesPresent":
			return filesPresent(predicate, facts);
		case "filesAbsent":
			return filesAbsent(predicate, facts);
		case "dependenciesPresent":
			return dependenciesPresent(predicate, facts);
		case "dependenciesAbsent":
			return dependenciesAbsent(predicate, facts);
		case "sizeAtMostKb":
			return sizeAtMostKb(predicate, facts);
		case "topicsAtLeast":
			return topicsAtLeast(predicate, facts);
		case "hostIn":
			return hostIn(predicate, facts);
		case "hostNotIn":
			return hostNotIn(predicate, facts);
		case "readmeMentions":
			return readmeMentions(predicate, facts);
		case "readmeSection":
			return readmeSection(predicate, facts);
		case "readmeImagesAtLeast":
			return readmeImagesAtLeast(predicate, facts);
	}
}
