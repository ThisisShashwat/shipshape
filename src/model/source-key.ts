/**
 * The pages a rule can cite: the keys of the Sources tables in docs/ship-requirements.md. The titles
 * and URLs belong to the catalogue; the keys are here so that a rule's citation is checked by the types.
 */
export const sourceKeys = [
	"I",
	"F",
	"S",
	"E",
	"D",
	"C",
	"H1",
	"H2",
	"Q",
	"G1",
	"G2",
	"G3",
	"G4",
	"G5",
] as const;

export type SourceKey = (typeof sourceKeys)[number];

/** A citation: a page and, when the rule comes from one part of it, that part ("Code URL, item 3"). */
export type SourceRef = {
	key: SourceKey;
	section?: string;
};
