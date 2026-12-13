import { whyText } from "../catalogue/why-text.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence } from "../model/outcome.ts";
import {
	changedFilesText,
	sinceCommitsText,
	sinceFilesText,
	sinceHeadline,
} from "./changes-text.ts";
import type { Check } from "./context.ts";
import { hostName } from "./host-name.ts";
import { question } from "./question.ts";
import { counted } from "./text.ts";

/** The rows that use the same repository, as `rows 2 and 5`, with this row named: `rows 2, 3 (this one) and 5`. */
function rowsText(batch: NonNullable<Facts["batch"]>): string {
	const rows = [...batch.sharedWith, batch.row].sort((a, b) => a - b);
	const named = rows.map((row) =>
		row === batch.row ? `${row} (this one)` : String(row),
	);
	return named.length <= 2
		? `rows ${named.join(" and ")}`
		: `rows ${named.slice(0, -1).join(", ")} and ${named.at(-1)}`;
}

const sharedEvidence = (facts: Facts): Evidence => {
	const { batch } = facts;
	return {
		label: "Shared Code URL in the batch",
		value:
			batch === undefined
				? "not a batch: a single check cannot see other projects"
				: batch.sharedWith.length === 0
					? `no other row of the ${counted(batch.rows, "row")} uses this repository`
					: `${counted(batch.sharedWith.length + 1, "row")} use this repository: ${rowsText(batch)}`,
	};
};

const earlierEvidence = (facts: Facts): Evidence => ({
	label: "The earlier date if given",
	value: facts.submission.previousSubmissionDate ?? "none given",
});

/** A sign of a duplicate: another row of the batch uses the repository, or the person gave the date of an earlier submission. */
const duplicateSigns = (facts: Facts): string[] => [
	...(facts.batch && facts.batch.sharedWith.length > 0
		? [`${rowsText(facts.batch)} use this repository`]
		: []),
	...(facts.submission.previousSubmissionDate
		? [`an earlier submission on ${facts.submission.previousSubmissionDate}`]
		: []),
];

const sharedUrl: Check = ({ facts }) => {
	const { batch } = facts;
	if (batch === undefined) {
		return {
			kind: "notApplicable",
			summary:
				"A single check cannot see other projects: check the rows together as a batch to find a repository that two of them share.",
		};
	}
	if (batch.sharedWith.length === 0) {
		return {
			kind: "met",
			summary: "No other row of the batch uses this repository.",
			evidence: [sharedEvidence(facts)],
		};
	}
	// Flagged, not asked: this rule is decided by data and takes no answer. The question is
	// DUP-JUSTIFIED's, which asks on this same sign and is the one that can end the verdict.
	return {
		kind: "borderline",
		summary: `${counted(batch.sharedWith.length + 1, "row")} use this repository (${rowsText(batch)}): each needs a duplicate justification.`,
		evidence: [sharedEvidence(facts)],
	};
};

const previous: Check = ({ facts }) => {
	const signs = duplicateSigns(facts);
	return {
		kind: "needsPerson",
		summary:
			signs.length === 0
				? "Nothing shows an earlier submission of this code, but only the submitter and the program's records know: check that it was not submitted before."
				: `Signs of an earlier submission: ${signs.join("; ")}. Check whether it is a team project, a real update or approved for more than one program.`,
		evidence: [sharedEvidence(facts), earlierEvidence(facts)],
	};
};

const justified: Check = ({ facts }) => {
	const signs = duplicateSigns(facts);
	if (signs.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"Nothing shows a duplicate (no other row of a batch uses this repository, and no earlier submission was given), so no justification is needed.",
		};
	}
	return {
		kind: "needsPerson",
		summary: `This may be a duplicate (${signs.join("; ")}): is it a team project, an update or an approved cross-program submission, with the reason written down?`,
		evidence: [
			{
				label: "The shared Code URL",
				value: facts.submission.codeUrl,
				url: facts.submission.codeUrl,
			},
			sharedEvidence(facts),
			earlierEvidence(facts),
		],
	};
};

/** The evidence of the update question, in the order of the catalogue question's labels. */
function updateEvidence(
	date: string,
	commits: string,
	files: string,
	changed: string,
): [string, string][] {
	return [
		["The earlier date if given", date],
		["Commits since the earlier date", commits],
		["Files changed since the earlier date", files],
		["The changed files", changed],
	];
}

const update: Check = ({ facts }) => {
	const date = facts.submission.previousSubmissionDate;
	if (date === undefined) {
		return {
			kind: "notApplicable",
			summary:
				"No earlier submission was given, so nothing shows that this is an update.",
		};
	}
	const ask = `An earlier submission was given (${date}): is this a meaningful update that is described as one and covers only the new work?`;
	const { since } = facts;
	if (since === undefined) {
		const none = "not read: the date is not written year-month-day";
		return question(
			`${ask} The commits since that date were not read: the date is not written year-month-day.`,
			updateEvidence(date, none, none, none),
		);
	}
	if (!since.ok) {
		const none = `not read: ${whyText(since.why)}`;
		return question(
			`${ask} The commits since that date could not be read: ${whyText(since.why)}.`,
			updateEvidence(date, none, none, none),
			{ at: 1, address: since.source.url },
		);
	}
	const { value } = since;
	return question(
		`${ask} Since then: ${sinceHeadline(value, date)}`,
		updateEvidence(
			date,
			sinceCommitsText(value, date),
			sinceFilesText(value, hostName(facts)),
			changedFilesText(value.files, value.linesKnown !== false),
		),
		{ at: 1, address: since.source.url },
	);
};

export const duplicateChecks: Record<string, Check> = {
	"DUP-SHARED-URL": sharedUrl,
	"DUP-PREVIOUS": previous,
	"DUP-JUSTIFIED": justified,
	"DUP-UPDATE-NEW-WORK": update,
};
