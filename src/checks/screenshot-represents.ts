import { whyText } from "../catalogue/why-text.ts";
import type { Facts } from "../model/facts.ts";
import type { Check } from "./context.ts";
import { question } from "./question.ts";
import { describeShot, didNotLoad, shotTarget } from "./screenshot-read.ts";
import { excerpt } from "./text.ts";

/** The project's title as a reviewer reads it: the README's first heading, else the repository's name. */
function titleOf(facts: Facts): string {
	const readme = facts.readme;
	const title = readme?.ok ? readme.value.summary.title : undefined;
	if (title !== undefined && title.trim() !== "") return excerpt(title);
	return facts.code.ok ? facts.code.value.name : "none found";
}

/**
 * SHOT-REPRESENTS: the screenshot shown beside the title and the description, with the one question.
 * It is asked when a person can look at the image; when the link is no web link, or the image did not
 * load, or is not an image, the other screenshot rules already say so and there is nothing to look at.
 */
const shotRepresents: Check = ({ facts }) => {
	const target = shotTarget(facts);
	if ("stop" in target) return target.stop;
	const { web } = target;
	const href = web.url.href;
	const shot = facts.screenshot;
	let seen: string;
	if (shot === undefined) {
		seen = "not loaded";
	} else if (!shot.ok) {
		if (didNotLoad(shot.why, facts)) {
			return {
				kind: "notApplicable",
				summary: "The screenshot did not load (SHOT-LOADS says so).",
			};
		}
		seen = `could not be loaded here (${whyText(shot.why)}); open the link`;
	} else if (shot.value.kind === "bytes" && shot.value.file.kind !== "image") {
		return {
			kind: "notApplicable",
			summary: "The file is not an image (SHOT-IMAGE-TYPE says so).",
		};
	} else {
		seen = describeShot(shot.value);
	}
	const description = (facts.submission.description ?? "").trim();
	return question(
		"Does the image show the real project: the running app or game, a photo of the build, or a render of the model, and not a logo, banner or stock image?",
		[
			["The image", `${href} (${seen})`],
			["The title", titleOf(facts)],
			[
				"The description",
				description === "" ? "none given" : excerpt(description),
			],
		],
		{ at: 0, address: href },
	);
};

export const screenshotQuestionChecks: Record<string, Check> = {
	"SHOT-REPRESENTS": shotRepresents,
};
