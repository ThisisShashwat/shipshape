/**
 * The plain words and patterns the eligibility rules show as evidence. They are neutral hits for a
 * person to weigh, never a verdict: a README that says "assignment" may mean a variable. Lists of
 * whole words, written normalised (lower case, letters and digits, one space between words).
 */

/** GitHub organizations whose repositories are Hack Club's. */
export const hackClubOwners: readonly string[] = ["hackclub"];

/** Words that point at a school assignment. */
export const schoolWords: readonly string[] = [
	"assignment",
	"homework",
	"coursework",
	"course project",
	"class project",
	"school project",
	"semester project",
	"term project",
	"final project for",
	"capstone",
];

/** A course code written the way universities do: `CS101`, `CSE 220`, `MATH-2410`. */
export const courseCodePattern =
	/\b(?:CS|CSE|CIS|COMP|ECE|EECS|ENGR|INFO|MATH|STAT)[\s-]?\d{2,4}[A-Z]?\b/g;

/** A school's name, said as a kind of school. */
export const institutionWords: readonly string[] = [
	"university",
	"college",
	"institute of technology",
	"polytechnic",
];

/** Words that point at a hackathon. */
export const hackathonWords: readonly string[] = [
	"hackathon",
	"built at",
	"made at",
];

/** Repository topics that name a hackathon. */
export const hackathonTopics: readonly string[] = ["hackathon", "hackathons"];

/** Words that point at a project followed from a tutorial or copied from another. */
export const originWords: readonly string[] = [
	"tutorial",
	"clone of",
	"cloned from",
	"follow along",
	"following along",
	"course",
	"udemy",
	"coursera",
];

/** File extensions of block-coding projects. */
export const blockCodingFiles: readonly string[] = [
	"sb3",
	"sb2",
	"sb",
	"mblock",
	"aia",
];
