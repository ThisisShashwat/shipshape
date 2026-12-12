import { countWords } from "../../analyse/words.ts";
import { contributionThresholds } from "../../catalogue/thresholds.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { descriptionChecks } from "../description.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { list } from "../readme-text.ts";
import { excerpt } from "../text.ts";
import { gathered, unreadable } from "../unreadable.ts";
import { describeLink } from "./registry.ts";

const notAPullRequest: Outcome = {
	kind: "notMet",
	summary:
		"The Code URL is not a link to a pull request: use the pull request's own address (github.com/owner/repo/pull/123) as the Code URL.",
	evidence: [{ label: "Pull request", value: "none: not a pull request link" }],
};

// CONTRIB-LINK

const contribLink: Check = ({ facts }) => {
	if (!facts.code.ok) {
		return {
			kind: "notApplicable",
			summary:
				"The Code URL is not a repository link (CODE-URL-VALID says so), so there is no pull request to read.",
		};
	}
	if (facts.code.value.pull === undefined) return notAPullRequest;
	const pull = gathered(facts.pull, "The pull request");
	if (!pull.ok) {
		return pull.why.reason === "not-found"
			? {
					kind: "notMet",
					summary: `The pull request ${facts.code.value.url}/pull/${facts.code.value.pull} was not found: check the number, and that the repository is public.`,
					evidence: [{ label: "Pull request", value: "not found" }],
				}
			: unreadable("The pull request", pull);
	}
	const { state, merged, draft, title, htmlUrl, baseRepo } = pull.value;
	const evidence = [
		{
			label: "Pull request",
			value: `${excerpt(title)} (${merged ? "merged" : state}${draft ? ", draft" : ""}) against ${baseRepo}`,
			url: htmlUrl,
		},
	];
	if (merged || state === "open") {
		return {
			kind: "met",
			summary: `The pull request is ${merged ? "merged" : "open"}.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			"The pull request is closed and was not merged, so it does not count: link a pull request that is open or merged.",
		evidence,
	};
};

// CONTRIB-LIVE

function changedPaths(facts: Facts): string {
	const files = facts.pullFiles;
	if (files === undefined) return "not read";
	if (!files.ok) return `not read (${whyText(files.why)})`;
	const { paths, truncated } = files.value;
	if (paths.length === 0) return "none";
	return `${list(paths, 5)}${truncated ? " (the first 100 files)" : ""}`;
}

const contribLive: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.kind === "repo" || link.kind === "release") {
		return {
			kind: "notMet",
			summary: `The Playable URL is ${describeLink(link, web.host)}, not the live project: link the running project (to the part your contribution changed, if there is one), so a reviewer can see the difference.`,
			evidence: [{ label: "Playable URL", value: href, url: href }],
		};
	}
	return question(
		"Does the link go to the part of the project that the contribution changed?",
		[
			[
				"The changed paths and the link",
				`${href}; changed: ${changedPaths(facts)}`,
			],
		],
		{ at: 0, address: href },
	);
};

// CONTRIB-DESC

/** A pull request's description without what its template adds: comments, checklists and headings. */
function ownWords(body: string): number {
	const text = body
		.replace(/<!--[\s\S]*?-->/g, " ")
		.split(/\r?\n/)
		.filter((line) => !/^\s*(?:[-*+]\s+)?\[[ xX]\]/.test(line))
		.filter((line) => !/^\s*#{1,6}\s/.test(line))
		.join("\n");
	return countWords(text);
}

const contribDesc: Check = (context) => {
	const { facts } = context;
	if (!facts.code.ok || facts.code.value.pull === undefined) {
		return {
			kind: "notApplicable",
			summary:
				"The Code URL is not a pull request link (CONTRIB-LINK says so).",
		};
	}
	const pull = gathered(facts.pull, "The pull request");
	if (!pull.ok) return unreadable("The pull request", pull);
	const needed = contributionThresholds.descriptionWords;
	const words = ownWords(pull.value.body);
	const description = descriptionChecks["DESC-CLEAR"]?.(context);
	const described = description?.kind === "met";
	const evidence = [
		{
			label: "The pull request's description",
			value: `${words} words of its own${words >= needed ? "" : ` (${needed} are needed)`}`,
			url: pull.value.htmlUrl,
		},
		{
			label: "The submission's description",
			value: described
				? "clear (DESC-CLEAR is met)"
				: (facts.submission.description?.trim() ?? "") === ""
					? "none given"
					: "not clear enough (DESC-CLEAR does not pass)",
		},
	];
	if (words >= needed) {
		return {
			kind: "met",
			summary: `The pull request describes what it adds or changes (${words} words).`,
			evidence,
		};
	}
	if (described) {
		return {
			kind: "met",
			summary:
				"The pull request has little text of its own, but the submission's description says what the contribution did.",
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `Neither the pull request (${words} words of its own) nor the submission's description says what the contribution added or changed: write a few sentences in the pull request.`,
		evidence,
	};
};

export const contributionChecks: Record<string, Check> = {
	"CONTRIB-LINK": contribLink,
	"CONTRIB-LIVE": contribLive,
	"CONTRIB-DESC": contribDesc,
};
