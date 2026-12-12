import { ruleById } from "../catalogue/index.ts";
import type { Result } from "../model/outcome.ts";
import type { ProgramResult, Report } from "../model/report.ts";
import type { Level } from "../model/rule.ts";

/** A result of a rule of a program's pack: it carries its own title, level and the page's words. */
export const isProgramResult = (result: Result): result is ProgramResult =>
	"says" in result;

/** The title of a result's rule: its own for a program's rule, the catalogue's for a universal one, the id when neither is known. */
export function titleOf(result: Result): string {
	return isProgramResult(result)
		? result.title
		: (ruleById.get(result.ruleId)?.title ?? result.ruleId);
}

export function levelOf(result: Result): Level | undefined {
	return isProgramResult(result)
		? result.level
		: ruleById.get(result.ruleId)?.level;
}

/** The universal results and those of the program's pack, when there is one. */
export function everyResult(report: Report): Result[] {
	return [...report.results, ...(report.program?.results ?? [])];
}
