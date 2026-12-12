import type { ProjectType } from "./project-type.ts";

/** What a person gives shipshape. There are no personal fields, on purpose. */
export type Submission = {
	codeUrl: string;
	playableUrl: string;
	screenshotUrl?: string;
	description?: string;
	/** Overrides the detected project types. */
	types?: ProjectType[];
	/** An ISO date, for the duplicate and update rules. */
	previousSubmissionDate?: string;
};
