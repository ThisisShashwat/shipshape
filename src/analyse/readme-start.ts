import { startStepPatterns } from "../catalogue/readme-words.ts";

/**
 * Whether a step of a list tells the reader to start the project ("Install X and start it", "press
 * Start", "Start the app"). Pure.
 */
export const isStartStep = (text: string): boolean =>
	startStepPatterns.some((pattern) => pattern.test(text));
