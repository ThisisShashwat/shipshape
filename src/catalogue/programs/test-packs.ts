// For tests only: a built-in pack as a person would write it, under an id of their own. Synthetic
// (the rules are the built-in ones, only the ids differ), so the results of the copy and of the
// original can be compared rule by rule.
import type { ProgramPack } from "../../model/program.ts";

/** The pack under the id `my<id>`, its rules numbered to match. */
export function ownCopy(pack: ProgramPack): ProgramPack {
	const id = `my${pack.id}`;
	return {
		...pack,
		id,
		rules: pack.rules.map((rule, index) => ({
			...rule,
			id: `PROG-${id.toUpperCase()}-${index + 1}`,
		})),
	};
}
