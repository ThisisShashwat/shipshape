import type { Facts } from "../model/facts.ts";
import { onceLoaded } from "../model/once-loaded.ts";
import type { Result } from "../model/outcome.ts";
import type { Section } from "./skeleton-text.ts";

/**
 * A starting README for a project whose README rules failed: only the sections the failed rules ask
 * for, with what shipshape knows filled in (the project's name, the languages and packages it
 * declares, the commands its manifest implies, the Playable URL) and a bracketed placeholder for
 * everything it does not. It never writes a claim about what the project does or looks like.
 *
 * This file decides which sections are wanted, which is cheap and needed to know whether to offer
 * the README at all. The writer (`skeleton-text.ts`) is a file of its own, fetched when a README is
 * asked for, because most checks never ask.
 */

/** The rules whose failure a skeleton answers (README rules, and the bill of materials rules of a hardware project, whose table can sit in the README), and the part of the README each one needs. */
const sectionOf: Record<string, Section> = {
	"README-WHAT": "intro",
	"README-SUBSTANCE": "intro",
	"README-IMAGE": "picture",
	"README-DEMO-LINK": "demo",
	"README-TECH": "tech",
	"HW-BOM": "bom",
	"HW-BOM-SPECIFIC": "bom",
	"HW-BOM-DETAILS": "bom",
	"README-SETUP": "setup",
	"README-RUN": "run",
};
/** A missing README, or one that is a starter's unchanged text, needs every part. */
const wholeReadme = ["README-PRESENT", "README-NOT-TEMPLATE"];

const sectionOrder: readonly Section[] = [
	"intro",
	"picture",
	"demo",
	"tech",
	"bom",
	"setup",
	"run",
];

/** The parts of a README that the README rules among `results` that failed or warned ask for, in the order of a README. */
function sectionsWanted(results: readonly Result[]): Section[] {
	const failed = results
		.filter((result) => result.status === "fail" || result.status === "warn")
		.map((result) => result.ruleId);
	const whole = failed.some((id) => wholeReadme.includes(id));
	const wanted = new Set(
		failed.flatMap((id) => (id in sectionOf ? [sectionOf[id] as Section] : [])),
	);
	// A whole README needs every part but the bill of materials, which only a hardware rule asks for.
	return sectionOrder.filter(
		(section) => wanted.has(section) || (whole && section !== "bom"),
	);
}

/** Whether a README rule failed or warned, so a starting README can be offered. Nothing is fetched to know. */
export function readmeSkeletonWanted(results: readonly Result[]): boolean {
	return sectionsWanted(results).length > 0;
}

const writer = onceLoaded(() => import("./skeleton-text.ts"));

/**
 * The skeleton for the README rules among `results` that failed or warned, or nothing when none did.
 * The facts are those the results were made from. The writer is fetched the first time a README is
 * asked for (a failed fetch is an `EngineLoadError`, and the next ask tries again).
 */
export async function readmeSkeleton(
	facts: Facts,
	results: readonly Result[],
): Promise<string | undefined> {
	const sections = sectionsWanted(results);
	if (sections.length === 0) return undefined;
	return (await writer.load()).writeSkeleton(sections, facts);
}
