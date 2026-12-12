import type { Submission } from "../model/submission.ts";
import { addressKey } from "./address.ts";
import { normaliseCodeKey } from "./url.ts";

/**
 * What identifies a project: the repository, the Playable URL and the screenshot. Two submissions
 * with the same key are about the same thing whatever else differs (the description, the project
 * type chosen), so the answers kept about one are about the other, and so are the facts read for it.
 */
export function projectKey(
	submission: Pick<Submission, "codeUrl" | "playableUrl" | "screenshotUrl">,
): string {
	return [
		normaliseCodeKey(submission.codeUrl),
		addressKey(submission.playableUrl) ?? "",
		addressKey(submission.screenshotUrl ?? "") ?? "",
	].join("|");
}
