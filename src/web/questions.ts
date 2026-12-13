import type { Result } from "../model/outcome.ts";
import type { ProgramReport } from "../model/report.ts";
import { applyingResults, groupResults } from "./results.ts";

/** The ids of the results in the order the page shows them: the universal ones by area, then those of the program's pack. */
export function shownOrder(
	results: readonly Result[],
	program?: ProgramReport,
): string[] {
	return [
		...groupResults(results).groups.flatMap((group) => group.results),
		...(program ? applyingResults(program) : []),
	].map((result) => result.ruleId);
}

/** One step through the shown results, stopping at the ends. With nothing current it starts at the first or the last. */
export function step(
	order: readonly string[],
	current: string | undefined,
	direction: 1 | -1,
): string | undefined {
	if (order.length === 0) return undefined;
	const index = current === undefined ? -1 : order.indexOf(current);
	if (index === -1) return direction === 1 ? order[0] : order.at(-1);
	return order[Math.min(order.length - 1, Math.max(0, index + direction))];
}

/** The next (or previous) question waiting for an answer, going round the end, or undefined when none is. */
export function nextOpen(
	order: readonly string[],
	open: ReadonlySet<string>,
	current: string | undefined,
	direction: 1 | -1,
): string | undefined {
	const at = current === undefined ? -1 : order.indexOf(current);
	// With nothing current, going forward starts before the first and going back after the last.
	const start = at === -1 ? (direction === 1 ? -1 : order.length) : at;
	for (let offset = 1; offset <= order.length; offset += 1) {
		const index =
			(((start + direction * offset) % order.length) + order.length) %
			order.length;
		const id = order[index];
		if (id !== undefined && open.has(id) && id !== current) return id;
	}
	return undefined;
}
