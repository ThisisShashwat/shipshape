import { whyText } from "../../catalogue/why-text.ts";
import type { Fact } from "../../model/fact.ts";
import type { ProbeFacts } from "../../model/playable.ts";

/** What the probe of the Playable URL says about a listing page, for evidence: the status, or why there is none. */
export function statusText(playable: Fact<ProbeFacts> | undefined): string {
	if (playable === undefined) return "not read";
	if (!playable.ok) return `not read (${whyText(playable.why)})`;
	if (!playable.value.readable) {
		return "not read (this browser cannot see what a store page answers)";
	}
	return `status ${playable.value.status}`;
}
