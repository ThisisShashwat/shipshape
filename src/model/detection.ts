import type { ProjectType } from "./project-type.ts";

/** One piece of evidence for a project type, with the points it adds (a negative number argues against). */
export type TypeSignal = {
	type: ProjectType;
	points: number;
	/** What was found, in words a person can check. */
	why: string;
};

export type DetectionConfidence = "high" | "medium" | "low";

/** What shipshape thinks a project is, and why. The person can always override it. */
export type TypeDetection = {
	/** The detected types, the best scoring first. Empty when nothing is certain enough. */
	types: ProjectType[];
	/** Total points per type, for every type that has a signal. */
	scores: Partial<Record<ProjectType, number>>;
	signals: TypeSignal[];
	confidence: DetectionConfidence;
};
