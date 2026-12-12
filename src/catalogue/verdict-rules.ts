/**
 * The rules whose failure means the project cannot be submitted as it stands (the "rejected" outcome
 * of a spot-check), not only that it needs changes: a disallowed format, and the eligibility and
 * duplicate questions a person answered "no" to. See section 15 of docs/ship-requirements.md.
 */
export const notEligibleRuleIds: readonly string[] = [
	"ELIG-FORMAT",
	"ELIG-NOT-PAID-WORK",
	"ELIG-NOT-SCHOOL",
	"ELIG-NOT-EXT-HACKATHON",
	"ELIG-ORIGINAL",
	"DUP-JUSTIFIED",
];
