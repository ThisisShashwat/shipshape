import type { Fact, Source, Why } from "../model/fact.ts";

/** What an engine step names a fact it could not read, and where a person could look at it themselves. */
export type FactLabel = { label: string; url: string };

/** A fact that was not read, with the reason. Used for what was skipped, as well as for what failed. */
export function unavailable<T>(
	why: Why,
	at: FactLabel,
	now: () => Date,
): Fact<T> {
	const source: Source = { ...at, readAt: now().toISOString() };
	return { ok: false, why, source };
}
