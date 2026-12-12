import type { RuleMeta } from "../model/rule.ts";
import type { SourceKey, SourceRef } from "../model/source-key.ts";

const guidelines =
	"https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR";

/** The pages the rules cite: the Sources tables of docs/ship-requirements.md. */
export const sources: Record<SourceKey, { title: string; url: string }> = {
	I: {
		title: "YSWS Project Submission Guidelines (the index page)",
		url: `${guidelines}/ysws-project-submission-guidelines`,
	},
	F: {
		title: "Required Submission Fields",
		url: `${guidelines}/required-submission-fields`,
	},
	S: {
		title: 'What Makes a Project "Shipped"?',
		url: `${guidelines}/what-makes-a-project-shipped`,
	},
	E: { title: "Project Exceptions", url: `${guidelines}/project-exceptions` },
	D: {
		title: "Duplicate and Updated Submissions",
		url: `${guidelines}/duplicate-and-updated-submissions`,
	},
	C: { title: "Spot-Checks", url: `${guidelines}/spot-checks` },
	H1: {
		title: "Override Hours Spent",
		url: `${guidelines}/override-hours-spent`,
	},
	H2: {
		title: "Override Hours Spent Justification",
		url: `${guidelines}/override-hours-spent-justification`,
	},
	Q: {
		title: "Essay on Hack Club's Quality and Integrity process",
		url: "https://news.hackclub.com/essays/quality-integrity-manager/",
	},
	G1: {
		title: "Stardance: writing a README",
		url: "https://stardance.hackclub.com/guides/great_readme",
	},
	G2: {
		title: "Macondo: what is shipping",
		url: "https://macondo.hackclub.com/docs/what-is-shipping",
	},
	G3: {
		title: "Macondo: submitting a design",
		url: "https://macondo.hackclub.com/docs/submitting-design",
	},
	G4: {
		title: "Stardance: shipping hardware",
		url: "https://stardance.hackclub.com/resources/shipping-hardware",
	},
	G5: {
		title: "Horizons shipping guide",
		url: "https://guides.horizons.hackclub.com/guides/shipping-guide/",
	},
};

/** A citation of one page, and of the part of it a rule comes from. */
export function cite(key: SourceKey, section?: string): SourceRef {
	return section === undefined ? { key } : { key, section };
}

/**
 * The pages about time records. A rule may borrow a standard from them (how much evidence a record
 * needs, what a good history looks like), but time records are out of scope, so no report points at them.
 */
const timeRecordSources: readonly SourceKey[] = ["H1", "H2"];

export type CitedPage = { title: string; url: string; section?: string };

/** The pages a rule's citations lead a reader to, for a report: every citation but those of the time record pages. */
export function citedPages(rule: Pick<RuleMeta, "sources">): CitedPage[] {
	return rule.sources
		.filter(({ key }) => !timeRecordSources.includes(key))
		.map(({ key, section }) => ({
			...sources[key],
			...(section === undefined ? {} : { section }),
		}));
}
