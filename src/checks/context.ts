import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";

/** What a check may look at: the gathered facts and the clock. A check never fetches anything. */
export type CheckContext = {
	facts: Facts;
	now: Date;
};

/**
 * The logic of one rule. It says what it found; it does not know its own level, which the engine
 * applies (a required rule that is not met fails, a recommended one warns).
 */
export type Check = (context: CheckContext) => Outcome;
